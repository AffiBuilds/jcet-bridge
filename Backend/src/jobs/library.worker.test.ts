import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { BookingStatus, ReminderStatus, ReminderType } from '@prisma/client';

const mocks = vi.hoisted(() => {
  const env = {
    NODE_ENV: 'test',
    WHATSAPP_ENABLED: true,
    WHATSAPP_BOOKING_CONFIRMATION_ENABLED: false,
    WHATSAPP_ACCESS_TOKEN: 'secret-token-xyz',
    WHATSAPP_PHONE_NUMBER_ID: '9988776655',
    WHATSAPP_GRAPH_VERSION: 'v21.0',
    WHATSAPP_TEMPLATE_LANGUAGE: 'en',
    WHATSAPP_DEFAULT_COUNTRY_CODE: '91',
    REMINDER_WORKER_INTERVAL_SECONDS: 60,
  };

  const prisma = {
    $transaction: vi.fn(),
    reminderLog: {
      findMany: vi.fn(),
      update: vi.fn(),
    },
  };

  const expirePendingBookings = vi.fn();
  const markOverdueBookings = vi.fn();

  return { env, prisma, expirePendingBookings, markOverdueBookings };
});

vi.mock('../config/env.js', () => ({ ENV: mocks.env }));
vi.mock('../config/db.js', () => ({ prisma: mocks.prisma }));
vi.mock('../services/booking.service.js', () => ({
  expirePendingBookings: mocks.expirePendingBookings,
  markOverdueBookings: mocks.markOverdueBookings,
}));

import {
  processDueReminders,
  resetRecipientThrottleForTests,
} from '../services/reminder-dispatcher.service.js';
import {
  scheduleBookingConfirmationReminder,
  scheduleCollectionReminders,
} from '../services/reminder-scheduler.service.js';
import { runLibraryWorkerTick } from './library.worker.js';

describe('library.worker & reminder scheduling/dispatching', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    resetRecipientThrottleForTests();
    mocks.env.WHATSAPP_ENABLED = true;
    mocks.env.WHATSAPP_BOOKING_CONFIRMATION_ENABLED = false;
    mocks.expirePendingBookings.mockResolvedValue(0);
    mocks.markOverdueBookings.mockResolvedValue(0);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.useRealTimers();
  });

  test('does not create any reminder rows when WHATSAPP_ENABLED is false', async () => {
    mocks.env.WHATSAPP_ENABLED = false;
    mocks.env.WHATSAPP_BOOKING_CONFIRMATION_ENABLED = true;

    const tx = {
      user: { findUnique: vi.fn().mockResolvedValue({ whatsappAlertsEnabled: true, phone: '9876543210' }) },
      reminderLog: { create: vi.fn() },
    };

    const now = new Date('2026-12-01T06:00:00.000Z');
    await scheduleBookingConfirmationReminder(tx as never, {
      bookingId: 'b1',
      studentId: 'u1',
      now,
    });
    await scheduleCollectionReminders(tx as never, {
      bookingId: 'b1',
      studentId: 'u1',
      dueDate: new Date('2026-12-15T18:29:59.999Z'),
      reminderDaysBeforeDue: 2,
      now,
    });

    expect(tx.reminderLog.create).not.toHaveBeenCalled();
  });

  test('marks reminder FAILED "recipient opted out" without calling fetch when user disabled alerts', async () => {
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    mocks.prisma.reminderLog.findMany.mockResolvedValue([
      {
        id: 'rem-1',
        userId: 'u1',
        type: ReminderType.PICKUP_CONFIRMATION,
        user: {
          name: 'Asha',
          phone: '9876543210',
          whatsappAlertsEnabled: false,
        },
        booking: {
          pickupDeadline: new Date('2026-12-02T06:00:00.000Z'),
          dueDate: new Date('2026-12-15T18:29:59.999Z'),
          bookCopy: { book: { title: 'Clean Code' } },
        },
      },
    ]);

    const result = await processDueReminders(new Date('2026-12-01T06:00:00.000Z'));

    expect(fetchMock).not.toHaveBeenCalled();
    expect(mocks.prisma.reminderLog.update).toHaveBeenCalledWith({
      where: { id: 'rem-1' },
      data: {
        status: ReminderStatus.FAILED,
        errorMessage: 'recipient opted out',
      },
    });
    expect(result).toEqual({
      sent: 0,
      failed: 1,
      throttled: 0,
      reminderIds: ['rem-1'],
    });
  });

  test('maps Meta API error to FAILED without leaking token or phone number', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({
        error: {
          message: 'Bad secret-token-xyz for 9876543210',
          code: 2,
        },
      }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    mocks.prisma.reminderLog.findMany.mockResolvedValue([
      {
        id: 'rem-2',
        userId: 'u2',
        type: ReminderType.RETURN_REMINDER,
        user: {
          name: 'Ravi',
          phone: '9876543210',
          whatsappAlertsEnabled: true,
        },
        booking: {
          pickupDeadline: new Date('2026-12-02T06:00:00.000Z'),
          dueDate: new Date('2026-12-15T18:29:59.999Z'),
          bookCopy: { book: { title: 'Computer Networks' } },
        },
      },
    ]);

    const result = await processDueReminders(new Date('2026-12-13T04:00:00.000Z'));

    expect(result.failed).toBe(1);
    const updateCall = mocks.prisma.reminderLog.update.mock.calls[0][0];
    expect(updateCall.data.status).toBe(ReminderStatus.FAILED);
    expect(updateCall.data.errorMessage).not.toContain('secret-token-xyz');
    expect(updateCall.data.errorMessage).not.toContain('9876543210');
  });

  test('runs expiry and overdue transitions with fake timers', async () => {
    vi.useFakeTimers();
    const fakeNow = new Date('2026-12-10T10:00:00.000Z');
    vi.setSystemTime(fakeNow);

    mocks.expirePendingBookings.mockResolvedValue(2);
    mocks.markOverdueBookings.mockResolvedValue(1);
    mocks.prisma.reminderLog.findMany.mockResolvedValue([]);

    const summary = await runLibraryWorkerTick(new Date());

    expect(mocks.expirePendingBookings).toHaveBeenCalledWith(fakeNow);
    expect(mocks.markOverdueBookings).toHaveBeenCalledWith(fakeNow);
    expect(summary).toEqual({
      skippedOverlap: false,
      expiredCount: 2,
      overdueCount: 1,
      sentCount: 0,
      failedCount: 0,
      throttledCount: 0,
      reminderIds: [],
    });

    // Keep BookingStatus referenced cleanly
    expect(BookingStatus.EXPIRED).toBe('EXPIRED');
    expect(BookingStatus.OVERDUE).toBe('OVERDUE');
  });
});
