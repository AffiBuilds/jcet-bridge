import crypto from 'node:crypto';
import { BookingStatus, Prisma, Role } from '@prisma/client';
import { prisma } from '../config/db.js';
import { dueDateFromToday, extendDueDate } from './library-dates.js';
import { emitLibraryBookingCreated, emitLibraryBookingUpdated } from './library.events.js';
import { getLibrarySettings } from './library-settings.service.js';
import {
  deletePendingRemindersForBooking,
  scheduleBookingConfirmationReminder,
  scheduleCollectionReminders,
  scheduleFutureDueReminders,
} from './reminder-scheduler.service.js';
import { triggerDueRemindersNonBlocking } from './reminder-dispatcher.service.js';

const ACTIVE_BOOKING_STATUSES = [
  BookingStatus.BOOKED,
  BookingStatus.COLLECTED,
  BookingStatus.OVERDUE,
];

const BOOKING_SELECT = {
  id: true,
  studentId: true,
  bookCopyId: true,
  status: true,
  qrExpiresAt: true,
  pickupDeadline: true,
  collectedAt: true,
  dueDate: true,
  returnedAt: true,
  renewalCount: true,
  createdAt: true,
  updatedAt: true,
  student: { select: { name: true, idNumber: true } },
  bookCopy: {
    select: {
      id: true,
      accessionNumber: true,
      book: { select: { id: true, title: true } },
    },
  },
} satisfies Prisma.BookingSelect;

type BookingRow = Prisma.BookingGetPayload<{ select: typeof BOOKING_SELECT }>;
export type BookingErrorCode =
  | 'NOT_FOUND'
  | 'ROLE_FORBIDDEN'
  | 'OVERDUE_BOOKING'
  | 'BOOKING_LIMIT_REACHED'
  | 'DUPLICATE_ACTIVE_BOOKING'
  | 'NO_AVAILABLE_COPIES'
  | 'COPY_JUST_TAKEN'
  | 'BOOKING_NOT_BOOKED'
  | 'BOOKING_EXPIRED'
  | 'BOOKING_GONE'
  | 'BOOKING_NOT_RENEWABLE'
  | 'BOOKING_NOT_RETURNABLE'
  | 'RENEWAL_LIMIT_REACHED'
  | 'BOOKING_CONFLICT';

export class BookingServiceError extends Error {
  constructor(
    public readonly code: BookingErrorCode,
    message: string
  ) {
    super(message);
    this.name = 'BookingServiceError';
  }
}

function isActiveCopyUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as {
    code?: unknown;
    meta?: { target?: unknown };
    message?: unknown;
  };
  if (candidate.code !== 'P2002') return false;

  const target = Array.isArray(candidate.meta?.target)
    ? candidate.meta.target.join(',')
    : String(candidate.meta?.target ?? '');
  const message = typeof candidate.message === 'string' ? candidate.message : '';
  return (
    target.includes('bookCopyId') ||
    target.includes('bookings_one_per_copy_partial_idx') ||
    message.includes('bookings_one_per_copy_partial_idx')
  );
}

function eventFor(booking: BookingRow) {
  return {
    bookingId: booking.id,
    studentId: booking.studentId,
    studentName: booking.student.name,
    studentIdNumber: booking.student.idNumber,
    bookId: booking.bookCopy.book.id,
    bookTitle: booking.bookCopy.book.title,
    accessionNumber: booking.bookCopy.accessionNumber,
    status: booking.status,
    pickupDeadline: booking.pickupDeadline.toISOString(),
    qrExpiresAt: booking.qrExpiresAt.toISOString(),
    collectedAt: booking.collectedAt?.toISOString() ?? null,
    dueDate: booking.dueDate?.toISOString() ?? null,
    returnedAt: booking.returnedAt?.toISOString() ?? null,
    renewalCount: booking.renewalCount,
    createdAt: booking.createdAt.toISOString(),
  };
}

async function expireBooking(
  transaction: Prisma.TransactionClient,
  booking: BookingRow,
  now: Date
): Promise<boolean> {
  const expired = await transaction.booking.updateMany({
    where: {
      id: booking.id,
      status: BookingStatus.BOOKED,
      qrExpiresAt: { lte: now },
    },
    data: { status: BookingStatus.EXPIRED },
  });
  if (expired.count !== 1) return false;

  await transaction.bookCopy.update({
    where: { id: booking.bookCopyId },
    data: { isAvailable: true },
  });
  await deletePendingRemindersForBooking(transaction, booking.id);
  return true;
}

export async function createBooking(
  studentId: string,
  bookId: string,
  now = new Date()
): Promise<BookingRow> {
  let booking: BookingRow;

  try {
    booking = await prisma.$transaction(
      async (transaction) => {
        const student = await transaction.user.findUnique({
          where: { id: studentId },
          select: { role: true },
        });
        if (!student) {
          throw new BookingServiceError('NOT_FOUND', 'Student not found.');
        }
        if (student.role !== Role.STUDENT) {
          throw new BookingServiceError('ROLE_FORBIDDEN', 'Only students can book books.');
        }

        const book = await transaction.book.findUnique({
          where: { id: bookId },
          select: { id: true },
        });
        if (!book) throw new BookingServiceError('NOT_FOUND', 'Book not found.');

        const overdueBooking = await transaction.booking.findFirst({
          where: { studentId, status: BookingStatus.OVERDUE },
          select: { id: true },
        });
        if (overdueBooking) {
          throw new BookingServiceError(
            'OVERDUE_BOOKING',
            'Return your overdue book before placing another booking.'
          );
        }

        const settings = await getLibrarySettings(transaction);
        const activeCount = await transaction.booking.count({
          where: { studentId, status: { in: ACTIVE_BOOKING_STATUSES } },
        });
        if (activeCount >= settings.maxActiveBookingsPerStudent) {
          throw new BookingServiceError(
            'BOOKING_LIMIT_REACHED',
            'You have reached the maximum number of active bookings.'
          );
        }

        const duplicateBooking = await transaction.booking.findFirst({
          where: {
            studentId,
            status: { in: ACTIVE_BOOKING_STATUSES },
            bookCopy: { bookId },
          },
          select: { id: true },
        });
        if (duplicateBooking) {
          throw new BookingServiceError(
            'DUPLICATE_ACTIVE_BOOKING',
            'You already have an active booking for this book.'
          );
        }

        const copy = await transaction.bookCopy.findFirst({
          where: {
            bookId,
            isAvailable: true,
            bookings: { none: { status: { in: ACTIVE_BOOKING_STATUSES } } },
          },
          orderBy: { createdAt: 'asc' },
          select: { id: true },
        });
        if (!copy) {
          throw new BookingServiceError(
            'NO_AVAILABLE_COPIES',
            'There are no available copies of this book.'
          );
        }

        const claimed = await transaction.bookCopy.updateMany({
          where: { id: copy.id, isAvailable: true },
          data: { isAvailable: false },
        });
        if (claimed.count !== 1) {
          throw new BookingServiceError(
            'COPY_JUST_TAKEN',
            'This copy was just taken. Please choose another book.'
          );
        }

        const pickupDeadline = new Date(
          now.getTime() + settings.pickupWindowHours * 60 * 60 * 1000
        );
        const createdBooking = await transaction.booking.create({
          data: {
            studentId,
            bookCopyId: copy.id,
            status: BookingStatus.BOOKED,
            qrToken: crypto.randomBytes(32).toString('base64url'),
            pickupDeadline,
            qrExpiresAt: pickupDeadline,
          },
          select: BOOKING_SELECT,
        });
        await scheduleBookingConfirmationReminder(transaction, {
          bookingId: createdBooking.id,
          studentId,
          now,
        });
        return createdBooking;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );
  } catch (error) {
    if (isActiveCopyUniqueViolation(error) || (error as { code?: string })?.code === 'P2034') {
      throw new BookingServiceError(
        isActiveCopyUniqueViolation(error) ? 'COPY_JUST_TAKEN' : 'BOOKING_CONFLICT',
        isActiveCopyUniqueViolation(error)
          ? 'This copy was just taken. Please choose another book.'
          : 'Another booking was placed at the same time. Please try again.'
      );
    }
    throw error;
  }

  emitLibraryBookingCreated(eventFor(booking));
  triggerDueRemindersNonBlocking();
  return booking;
}

export async function cancelBooking(
  studentId: string,
  bookingId: string,
  now = new Date()
): Promise<BookingRow> {
  const result = await prisma.$transaction(async (transaction) => {
    const booking = await transaction.booking.findFirst({
      where: { id: bookingId, studentId },
      select: BOOKING_SELECT,
    });
    if (!booking) throw new BookingServiceError('NOT_FOUND', 'Booking not found.');
    if (booking.status !== BookingStatus.BOOKED) {
      throw new BookingServiceError('BOOKING_NOT_BOOKED', 'Only booked reservations can be cancelled.');
    }
    if (booking.qrExpiresAt <= now) {
      const expired = await expireBooking(transaction, booking, now);
      return { kind: expired ? 'expired' as const : 'changed' as const, booking };
    }

    const cancelled = await transaction.booking.updateMany({
      where: { id: bookingId, studentId, status: BookingStatus.BOOKED },
      data: { status: BookingStatus.CANCELLED },
    });
    if (cancelled.count !== 1) {
      throw new BookingServiceError('BOOKING_CONFLICT', 'Booking was updated by another request.');
    }
    await transaction.bookCopy.update({
      where: { id: booking.bookCopyId },
      data: { isAvailable: true },
    });
    await deletePendingRemindersForBooking(transaction, bookingId);
    return {
      kind: 'updated' as const,
      booking: { ...booking, status: BookingStatus.CANCELLED },
    };
  });

  if (result.kind === 'expired') {
    emitLibraryBookingUpdated({ ...eventFor(result.booking), status: BookingStatus.EXPIRED });
    throw new BookingServiceError('BOOKING_EXPIRED', 'The pickup window has expired.');
  }
  if (result.kind === 'changed') {
    throw new BookingServiceError('BOOKING_CONFLICT', 'Booking was updated by another request.');
  }
  emitLibraryBookingUpdated(eventFor(result.booking));
  return result.booking;
}

export async function getBookingQr(
  studentId: string,
  bookingId: string,
  now = new Date()
): Promise<{ qrToken: string; expiresAt: Date }> {
  const result = await prisma.$transaction(async (transaction) => {
    const booking = await transaction.booking.findFirst({
      where: { id: bookingId, studentId },
      select: { ...BOOKING_SELECT, qrToken: true },
    });
    if (!booking) throw new BookingServiceError('NOT_FOUND', 'Booking not found.');
    if (booking.status !== BookingStatus.BOOKED) {
      return { kind: 'gone' as const, booking };
    }
    if (booking.qrExpiresAt <= now) {
      const expired = await expireBooking(transaction, booking, now);
      return { kind: expired ? 'expired' as const : 'changed' as const, booking };
    }
    return { kind: 'qr' as const, booking };
  });

  if (result.kind === 'expired') {
    emitLibraryBookingUpdated({ ...eventFor(result.booking), status: BookingStatus.EXPIRED });
    throw new BookingServiceError('BOOKING_EXPIRED', 'The pickup window has expired.');
  }
  if (result.kind !== 'qr') {
    throw new BookingServiceError('BOOKING_GONE', 'This booking QR code is no longer available.');
  }
  return { qrToken: result.booking.qrToken, expiresAt: result.booking.qrExpiresAt };
}

export async function scanBooking(
  token: string,
  now = new Date()
): Promise<{
  id: string;
  status: BookingStatus;
  student: { name: string; idNumber: string };
  book: { title: string; accessionNumber: string };
  pickupDeadline: Date;
  qrExpiresAt: Date;
  collectedAt: Date | null;
  dueDate: Date | null;
}> {
  const result = await prisma.$transaction(async (transaction) => {
    const booking = await transaction.booking.findUnique({
      where: { qrToken: token },
      select: {
        ...BOOKING_SELECT,
      },
    });
    if (!booking) throw new BookingServiceError('NOT_FOUND', 'Booking not found.');
    if (booking.status === BookingStatus.COLLECTED) {
      return { kind: 'collected' as const, booking };
    }
    if (booking.status === BookingStatus.EXPIRED) {
      return { kind: 'expired' as const, booking };
    }
    if (booking.status !== BookingStatus.BOOKED) {
      return { kind: 'gone' as const, booking };
    }
    if (booking.qrExpiresAt <= now) {
      const expired = await expireBooking(transaction, booking, now);
      return { kind: expired ? 'expired' as const : 'changed' as const, booking };
    }
    return { kind: 'booking' as const, booking };
  });

  if (result.kind === 'expired') {
    if (result.booking.status === BookingStatus.BOOKED) {
      emitLibraryBookingUpdated({ ...eventFor(result.booking), status: BookingStatus.EXPIRED });
    }
    throw new BookingServiceError('BOOKING_EXPIRED', 'The pickup window has expired.');
  }
  if (result.kind === 'collected') {
    throw new BookingServiceError(
      'BOOKING_NOT_BOOKED',
      'This booking has already been collected.'
    );
  }
  if (result.kind !== 'booking') {
    throw new BookingServiceError('BOOKING_GONE', 'This booking is expired or no longer active.');
  }

  const booking = result.booking;
  return {
    id: booking.id,
    status: booking.status,
    student: booking.student,
    book: {
      title: booking.bookCopy.book.title,
      accessionNumber: booking.bookCopy.accessionNumber,
    },
    pickupDeadline: booking.pickupDeadline,
    qrExpiresAt: booking.qrExpiresAt,
    collectedAt: booking.collectedAt,
    dueDate: booking.dueDate,
  };
}

export async function collectBooking(
  bookingId: string,
  librarianId: string,
  now = new Date()
): Promise<BookingRow> {
  const result = await prisma.$transaction(async (transaction) => {
    const booking = await transaction.booking.findUnique({
      where: { id: bookingId },
      select: BOOKING_SELECT,
    });
    if (!booking) throw new BookingServiceError('NOT_FOUND', 'Booking not found.');
    if (booking.status !== BookingStatus.BOOKED) {
      throw new BookingServiceError('BOOKING_NOT_BOOKED', 'Only booked reservations can be collected.');
    }
    if (booking.qrExpiresAt <= now) {
      const expired = await expireBooking(transaction, booking, now);
      return { kind: expired ? 'expired' as const : 'changed' as const, booking };
    }

    const settings = await getLibrarySettings(transaction);
    const dueDate = dueDateFromToday(now, settings.loanDays);
    const collected = await transaction.booking.updateMany({
      where: {
        id: bookingId,
        status: BookingStatus.BOOKED,
        qrExpiresAt: { gt: now },
      },
      data: {
        status: BookingStatus.COLLECTED,
        collectedAt: now,
        collectedById: librarianId,
        dueDate,
      },
    });
    if (collected.count !== 1) {
      return { kind: 'changed' as const, booking };
    }
    await scheduleCollectionReminders(transaction, {
      bookingId,
      studentId: booking.studentId,
      dueDate,
      reminderDaysBeforeDue: settings.reminderDaysBeforeDue,
      now,
    });
    return {
      kind: 'updated' as const,
      booking: {
        ...booking,
        status: BookingStatus.COLLECTED,
        collectedAt: now,
        dueDate,
      },
    };
  });

  if (result.kind === 'expired') {
    emitLibraryBookingUpdated({ ...eventFor(result.booking), status: BookingStatus.EXPIRED });
    throw new BookingServiceError('BOOKING_EXPIRED', 'The pickup window has expired.');
  }
  if (result.kind === 'changed') {
    throw new BookingServiceError('BOOKING_CONFLICT', 'Booking was updated by another request.');
  }
  emitLibraryBookingUpdated(eventFor(result.booking));
  triggerDueRemindersNonBlocking();
  return result.booking;
}

export async function returnBooking(
  bookingId: string,
  librarianId: string,
  now = new Date()
): Promise<BookingRow> {
  const booking = await prisma.$transaction(async (transaction) => {
    const current = await transaction.booking.findUnique({
      where: { id: bookingId },
      select: BOOKING_SELECT,
    });
    if (!current) throw new BookingServiceError('NOT_FOUND', 'Booking not found.');
    if (
      current.status !== BookingStatus.COLLECTED &&
      current.status !== BookingStatus.OVERDUE
    ) {
      throw new BookingServiceError(
        'BOOKING_NOT_RETURNABLE',
        'Only collected or overdue books can be returned.'
      );
    }

    const returned = await transaction.booking.updateMany({
      where: {
        id: bookingId,
        status: { in: [BookingStatus.COLLECTED, BookingStatus.OVERDUE] },
      },
      data: {
        status: BookingStatus.RETURNED,
        returnedAt: now,
        returnedById: librarianId,
      },
    });
    if (returned.count !== 1) {
      throw new BookingServiceError('BOOKING_CONFLICT', 'Booking was updated by another request.');
    }
    await transaction.bookCopy.update({
      where: { id: current.bookCopyId },
      data: { isAvailable: true },
    });
    await deletePendingRemindersForBooking(transaction, bookingId);
    return {
      ...current,
      status: BookingStatus.RETURNED,
      returnedAt: now,
    };
  });

  emitLibraryBookingUpdated(eventFor(booking));
  return booking;
}

export async function renewBooking(
  studentId: string,
  bookingId: string,
  now = new Date()
): Promise<BookingRow> {
  const booking = await prisma.$transaction(async (transaction) => {
    const current = await transaction.booking.findFirst({
      where: { id: bookingId, studentId },
      select: BOOKING_SELECT,
    });
    if (!current) throw new BookingServiceError('NOT_FOUND', 'Booking not found.');
    if (current.status !== BookingStatus.COLLECTED || !current.dueDate) {
      throw new BookingServiceError(
        'BOOKING_NOT_RENEWABLE',
        'Only collected and not-yet-due bookings can be renewed.'
      );
    }
    if (current.dueDate < now) {
      throw new BookingServiceError('BOOKING_NOT_RENEWABLE', 'Overdue bookings cannot be renewed.');
    }

    const settings = await getLibrarySettings(transaction);
    if (current.renewalCount >= settings.maxRenewals) {
      throw new BookingServiceError('RENEWAL_LIMIT_REACHED', 'The renewal limit has been reached.');
    }

    const dueDate = extendDueDate(current.dueDate, settings.loanDays);
    const renewed = await transaction.booking.updateMany({
      where: {
        id: bookingId,
        studentId,
        status: BookingStatus.COLLECTED,
        dueDate: { gte: now },
        renewalCount: { lt: settings.maxRenewals },
      },
      data: { dueDate, renewalCount: { increment: 1 } },
    });
    if (renewed.count !== 1) {
      throw new BookingServiceError('BOOKING_CONFLICT', 'Booking was updated by another request.');
    }
    await deletePendingRemindersForBooking(transaction, bookingId);
    await scheduleFutureDueReminders(transaction, {
      bookingId,
      studentId,
      dueDate,
      reminderDaysBeforeDue: settings.reminderDaysBeforeDue,
      now,
    });
    return {
      ...current,
      dueDate,
      renewalCount: current.renewalCount + 1,
    };
  });

  emitLibraryBookingUpdated(eventFor(booking));
  return booking;
}

export async function expirePendingBookings(now = new Date()): Promise<number> {
  const expiredBookings = await prisma.$transaction(async (transaction) => {
    const candidates = await transaction.booking.findMany({
      where: {
        status: BookingStatus.BOOKED,
        qrExpiresAt: { lte: now },
      },
      orderBy: { qrExpiresAt: 'asc' },
      take: 100,
      select: BOOKING_SELECT,
    });
    const expired: BookingRow[] = [];

    for (const booking of candidates) {
      if (await expireBooking(transaction, booking, now)) {
        expired.push({ ...booking, status: BookingStatus.EXPIRED });
      }
    }

    return expired;
  });

  for (const booking of expiredBookings) {
    emitLibraryBookingUpdated(eventFor(booking));
  }
  return expiredBookings.length;
}

export async function markOverdueBookings(now = new Date()): Promise<number> {
  const overdueBookings = await prisma.$transaction(async (transaction) => {
    const candidates = await transaction.booking.findMany({
      where: {
        status: BookingStatus.COLLECTED,
        dueDate: { lt: now },
      },
      orderBy: { dueDate: 'asc' },
      take: 100,
      select: BOOKING_SELECT,
    });
    const updated: BookingRow[] = [];

    for (const booking of candidates) {
      const res = await transaction.booking.updateMany({
        where: {
          id: booking.id,
          status: BookingStatus.COLLECTED,
          dueDate: { lt: now },
        },
        data: { status: BookingStatus.OVERDUE },
      });
      if (res.count === 1) {
        updated.push({ ...booking, status: BookingStatus.OVERDUE });
      }
    }

    return updated;
  });

  for (const booking of overdueBookings) {
    emitLibraryBookingUpdated(eventFor(booking));
  }
  return overdueBookings.length;
}
