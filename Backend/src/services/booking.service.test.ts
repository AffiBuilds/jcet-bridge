import { beforeEach, describe, expect, test, vi } from 'vitest';
import { BookingStatus, Role } from '@prisma/client';

const mocks = vi.hoisted(() => {
  const transactionClient = {
    user: { findUnique: vi.fn() },
    book: { findUnique: vi.fn() },
    bookCopy: {
      findFirst: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    booking: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      updateMany: vi.fn(),
    },
  };
  return {
    transactionClient,
    transaction: vi.fn(),
    getSettings: vi.fn(),
    emitCreated: vi.fn(),
    emitUpdated: vi.fn(),
  };
});

vi.mock('../config/db.js', () => ({
  prisma: { $transaction: mocks.transaction },
}));

vi.mock('./library-settings.service.js', () => ({
  getLibrarySettings: mocks.getSettings,
}));

vi.mock('./library.events.js', () => ({
  emitLibraryBookingCreated: mocks.emitCreated,
  emitLibraryBookingUpdated: mocks.emitUpdated,
}));

import {
  BookingServiceError,
  cancelBooking,
  collectBooking,
  createBooking,
  getBookingQr,
  renewBooking,
  scanBooking,
} from './booking.service.js';

const now = new Date('2026-03-10T07:00:00.000Z');
const defaultSettings = {
  id: 'singleton',
  loanDays: 14,
  pickupWindowHours: 24,
  maxActiveBookingsPerStudent: 3,
  reminderDaysBeforeDue: 2,
  maxRenewals: 1,
  updatedAt: now,
};

const bookingRecord = (overrides: Record<string, unknown> = {}) => ({
  id: 'booking123',
  studentId: 'student123',
  bookCopyId: 'copy123',
  status: BookingStatus.BOOKED,
  qrToken: 'qr-token-secret',
  qrExpiresAt: new Date('2026-03-11T07:00:00.000Z'),
  pickupDeadline: new Date('2026-03-11T07:00:00.000Z'),
  collectedAt: null,
  dueDate: null,
  returnedAt: null,
  renewalCount: 0,
  createdAt: now,
  updatedAt: now,
  bookCopy: {
    id: 'copy123',
    accessionNumber: 'ACC-1',
    book: { id: 'book123', title: 'Book title' },
  },
  ...overrides,
});

describe('booking service', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.transaction.mockImplementation(
      (callback: (transaction: typeof mocks.transactionClient) => Promise<unknown>) =>
        callback(mocks.transactionClient)
    );
    mocks.getSettings.mockResolvedValue(defaultSettings);
    mocks.transactionClient.user.findUnique.mockResolvedValue({ role: Role.STUDENT });
    mocks.transactionClient.book.findUnique.mockResolvedValue({ id: 'book123' });
    mocks.transactionClient.booking.findFirst.mockResolvedValue(null);
    mocks.transactionClient.booking.findUnique.mockResolvedValue(bookingRecord());
    mocks.transactionClient.booking.count.mockResolvedValue(0);
    mocks.transactionClient.bookCopy.findFirst.mockResolvedValue({ id: 'copy123' });
    mocks.transactionClient.bookCopy.updateMany.mockResolvedValue({ count: 1 });
    mocks.transactionClient.bookCopy.update.mockResolvedValue({});
    mocks.transactionClient.booking.updateMany.mockResolvedValue({ count: 1 });
    mocks.transactionClient.booking.create.mockResolvedValue(bookingRecord());
  });

  test('rejects when the student has reached the active-booking limit', async () => {
    mocks.transactionClient.booking.count.mockResolvedValue(3);

    await expect(createBooking('student123', 'book123', now)).rejects.toMatchObject({
      code: 'BOOKING_LIMIT_REACHED',
    });
    expect(mocks.transactionClient.bookCopy.findFirst).not.toHaveBeenCalled();
  });

  test('blocks students with an overdue booking', async () => {
    mocks.transactionClient.booking.findFirst.mockResolvedValueOnce({ id: 'overdue123' });

    await expect(createBooking('student123', 'book123', now)).rejects.toMatchObject({
      code: 'OVERDUE_BOOKING',
    });
  });

  test('blocks a duplicate active booking for the same book', async () => {
    mocks.transactionClient.booking.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'existing123' });

    await expect(createBooking('student123', 'book123', now)).rejects.toMatchObject({
      code: 'DUPLICATE_ACTIVE_BOOKING',
    });
  });

  test('maps the active-copy unique violation to a just-taken conflict', async () => {
    mocks.transactionClient.booking.create.mockRejectedValue({
      code: 'P2002',
      meta: { target: ['bookCopyId'] },
    });

    await expect(createBooking('student123', 'book123', now)).rejects.toMatchObject({
      code: 'COPY_JUST_TAKEN',
    });
  });

  test('returns a conflict when a concurrent collect already changed the booking', async () => {
    mocks.transactionClient.booking.updateMany.mockResolvedValue({ count: 0 });

    await expect(collectBooking('booking123', 'librarian123', now)).rejects.toMatchObject({
      code: 'BOOKING_CONFLICT',
    });
  });

  test('expires an overdue pickup QR and responds with 410 semantics', async () => {
    mocks.transactionClient.booking.findUnique.mockResolvedValue(
      bookingRecord({ qrExpiresAt: new Date('2026-03-10T06:59:59.000Z') })
    );

    await expect(scanBooking('qr-token-secret', now)).rejects.toMatchObject({
      code: 'BOOKING_EXPIRED',
    });
    expect(mocks.transactionClient.booking.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: BookingStatus.EXPIRED } })
    );
    expect(mocks.transactionClient.bookCopy.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { isAvailable: true } })
    );
    expect(mocks.emitUpdated).toHaveBeenCalledWith(
      expect.objectContaining({ status: BookingStatus.EXPIRED })
    );
  });

  test('does not renew after the configured renewal limit', async () => {
    mocks.transactionClient.booking.findFirst.mockResolvedValue(
      bookingRecord({
        status: BookingStatus.COLLECTED,
        dueDate: new Date('2026-03-25T18:29:59.999Z'),
        renewalCount: 1,
      })
    );

    await expect(renewBooking('student123', 'booking123', now)).rejects.toMatchObject({
      code: 'RENEWAL_LIMIT_REACHED',
    });
    expect(mocks.transactionClient.booking.updateMany).not.toHaveBeenCalled();
  });

  test('returns the same not-found error for a QR owned by another student', async () => {
    mocks.transactionClient.booking.findFirst.mockResolvedValue(null);

    await expect(getBookingQr('different-student', 'booking123', now)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  test('cancelling an expired booking releases its copy and reports expiry', async () => {
    mocks.transactionClient.booking.findFirst.mockResolvedValue(
      bookingRecord({ qrExpiresAt: new Date('2026-03-10T06:59:59.000Z') })
    );

    await expect(cancelBooking('student123', 'booking123', now)).rejects.toBeInstanceOf(
      BookingServiceError
    );
    expect(mocks.transactionClient.bookCopy.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { isAvailable: true } })
    );
  });
});
