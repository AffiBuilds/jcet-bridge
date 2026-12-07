import { Prisma, ReminderStatus, ReminderType } from '@prisma/client';
import { ENV } from '../config/env.js';
import { istNineAmAfterDays } from './library-dates.js';
import { normalizeWhatsAppPhone } from './whatsapp.service.js';

function isUniqueConstraintError(error: unknown): boolean {
  return (
    Boolean(error) &&
    typeof error === 'object' &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

async function createReminderSafe(
  transaction: Prisma.TransactionClient,
  data: {
    bookingId: string;
    userId: string;
    type: ReminderType;
    scheduledFor: Date;
  }
): Promise<void> {
  try {
    await transaction.reminderLog.create({
      data: {
        bookingId: data.bookingId,
        userId: data.userId,
        type: data.type,
        scheduledFor: data.scheduledFor,
        status: ReminderStatus.PENDING,
      },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return;
    }
    throw error;
  }
}

async function isStudentEligibleForWhatsApp(
  transaction: Prisma.TransactionClient,
  studentId: string
): Promise<boolean> {
  if (!ENV.WHATSAPP_ENABLED) return false;

  const student = await transaction.user.findUnique({
    where: { id: studentId },
    select: { whatsappAlertsEnabled: true, phone: true },
  });

  if (!student || !student.whatsappAlertsEnabled) {
    return false;
  }

  return normalizeWhatsAppPhone(student.phone) !== null;
}

export async function scheduleBookingConfirmationReminder(
  transaction: Prisma.TransactionClient,
  params: { bookingId: string; studentId: string; now: Date }
): Promise<void> {
  if (!ENV.WHATSAPP_ENABLED || !ENV.WHATSAPP_BOOKING_CONFIRMATION_ENABLED) {
    return;
  }
  if (!(await isStudentEligibleForWhatsApp(transaction, params.studentId))) {
    return;
  }

  await createReminderSafe(transaction, {
    bookingId: params.bookingId,
    userId: params.studentId,
    type: ReminderType.BOOKING_CONFIRMATION,
    scheduledFor: params.now,
  });
}

export async function scheduleCollectionReminders(
  transaction: Prisma.TransactionClient,
  params: {
    bookingId: string;
    studentId: string;
    dueDate: Date;
    reminderDaysBeforeDue: number;
    now: Date;
  }
): Promise<void> {
  if (!(await isStudentEligibleForWhatsApp(transaction, params.studentId))) {
    return;
  }

  await createReminderSafe(transaction, {
    bookingId: params.bookingId,
    userId: params.studentId,
    type: ReminderType.PICKUP_CONFIRMATION,
    scheduledFor: params.now,
  });

  await scheduleFutureDueReminders(transaction, params);
}

export async function scheduleFutureDueReminders(
  transaction: Prisma.TransactionClient,
  params: {
    bookingId: string;
    studentId: string;
    dueDate: Date;
    reminderDaysBeforeDue: number;
    now: Date;
  }
): Promise<void> {
  if (!(await isStudentEligibleForWhatsApp(transaction, params.studentId))) {
    return;
  }

  const returnReminderAt = istNineAmAfterDays(
    params.dueDate,
    -params.reminderDaysBeforeDue
  );
  if (returnReminderAt > params.now) {
    await createReminderSafe(transaction, {
      bookingId: params.bookingId,
      userId: params.studentId,
      type: ReminderType.RETURN_REMINDER,
      scheduledFor: returnReminderAt,
    });
  }

  const overdueNoticeAt = istNineAmAfterDays(params.dueDate, 1);
  await createReminderSafe(transaction, {
    bookingId: params.bookingId,
    userId: params.studentId,
    type: ReminderType.OVERDUE_NOTICE,
    scheduledFor: overdueNoticeAt,
  });
}

export async function deletePendingRemindersForBooking(
  transaction: Prisma.TransactionClient,
  bookingId: string
): Promise<void> {
  if (!transaction.reminderLog?.deleteMany) return;
  await transaction.reminderLog.deleteMany({
    where: {
      bookingId,
      status: ReminderStatus.PENDING,
    },
  });
}
