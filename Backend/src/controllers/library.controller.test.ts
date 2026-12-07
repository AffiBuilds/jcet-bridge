import { beforeEach, describe, expect, test, vi } from 'vitest';
import { BookingStatus } from '@prisma/client';
import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.middleware.js';

const mocks = vi.hoisted(() => {
  const transactionClient = {
    booking: {
      findFirst: vi.fn(),
      updateMany: vi.fn(),
    },
    bookCopy: { update: vi.fn() },
  };
  return {
    transactionClient,
    transaction: vi.fn(),
    emitUpdated: vi.fn(),
  };
});

vi.mock('../config/db.js', () => ({
  prisma: { $transaction: mocks.transaction },
}));

vi.mock('../services/library.events.js', () => ({
  emitLibraryBookingCreated: vi.fn(),
  emitLibraryBookingUpdated: mocks.emitUpdated,
}));

import { getStudentBookingQr } from './library.controller.js';

describe('library controller', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.transaction.mockImplementation(
      (callback: (transaction: typeof mocks.transactionClient) => Promise<unknown>) =>
        callback(mocks.transactionClient)
    );
    mocks.transactionClient.booking.findFirst.mockResolvedValue({
      id: 'booking123',
      studentId: 'student123',
      bookCopyId: 'copy123',
      status: BookingStatus.BOOKED,
      qrToken: 'test-fixture-value',
      qrExpiresAt: new Date('2000-01-01T00:00:00.000Z'),
      pickupDeadline: new Date('2000-01-01T00:00:00.000Z'),
      collectedAt: null,
      dueDate: null,
      returnedAt: null,
      renewalCount: 0,
      createdAt: new Date('2026-03-10T06:00:00.000Z'),
      updatedAt: new Date('2026-03-10T06:00:00.000Z'),
      student: { name: 'Student Example', idNumber: '2JH24CS001' },
      bookCopy: {
        id: 'copy123',
        accessionNumber: 'ACC-1',
        book: { id: 'book123', title: 'Book title' },
      },
    });
    mocks.transactionClient.booking.updateMany.mockResolvedValue({ count: 1 });
    mocks.transactionClient.bookCopy.update.mockResolvedValue({});
  });

  test('returns HTTP 410 when an owned QR has expired', async () => {
    const request = {
      params: { id: 'c123456789012345678901234' },
      user: {
        userId: 'student123',
        idNumber: '2JH24CS001',
        email: 'student@example.test',
        role: 'STUDENT',
        name: 'Student',
      },
    } as unknown as AuthenticatedRequest;
    const response = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    } as unknown as Response;

    getStudentBookingQr(request, response, vi.fn());
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(response.status).toHaveBeenCalledWith(410);
    expect(mocks.emitUpdated).toHaveBeenCalledWith(
      expect.objectContaining({ status: BookingStatus.EXPIRED })
    );
  });
});
