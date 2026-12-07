import { ReminderStatus } from '@prisma/client';
import { prisma } from '../config/db.js';
import { ENV } from '../config/env.js';
import { buildLibraryTemplatePayload } from './whatsapp-templates.js';
import {
  normalizeWhatsAppPhone,
  sendTemplateMessage,
  WhatsAppSendError,
} from './whatsapp.service.js';

const MAX_REMINDERS_PER_RUN = 20;
const RECIPIENT_THROTTLE_MS = 7_000;

const lastSentByUserMs = new Map<string, number>();

export function resetRecipientThrottleForTests(): void {
  lastSentByUserMs.clear();
}

export interface ProcessDueRemindersResult {
  sent: number;
  failed: number;
  throttled: number;
  reminderIds: string[];
}

function toSafeShortError(error: unknown): string {
  if (error instanceof WhatsAppSendError) {
    return error.message.slice(0, 200);
  }
  return 'WhatsApp delivery failed.';
}

export async function processDueReminders(
  now = new Date()
): Promise<ProcessDueRemindersResult> {
  if (!ENV.WHATSAPP_ENABLED) {
    return { sent: 0, failed: 0, throttled: 0, reminderIds: [] };
  }

  const dueRows = await prisma.reminderLog.findMany({
    where: {
      status: ReminderStatus.PENDING,
      scheduledFor: { lte: now },
    },
    orderBy: { scheduledFor: 'asc' },
    take: MAX_REMINDERS_PER_RUN,
    select: {
      id: true,
      userId: true,
      type: true,
      user: {
        select: {
          name: true,
          phone: true,
          whatsappAlertsEnabled: true,
        },
      },
      booking: {
        select: {
          pickupDeadline: true,
          dueDate: true,
          bookCopy: {
            select: {
              book: { select: { title: true } },
            },
          },
        },
      },
    },
  });

  let sent = 0;
  let failed = 0;
  let throttled = 0;
  const reminderIds: string[] = [];

  for (const row of dueRows) {
    if (!row.user.whatsappAlertsEnabled) {
      await prisma.reminderLog.update({
        where: { id: row.id },
        data: {
          status: ReminderStatus.FAILED,
          errorMessage: 'recipient opted out',
        },
      });
      failed++;
      reminderIds.push(row.id);
      continue;
    }

    const normalizedPhone = normalizeWhatsAppPhone(row.user.phone);
    if (!normalizedPhone) {
      await prisma.reminderLog.update({
        where: { id: row.id },
        data: {
          status: ReminderStatus.FAILED,
          errorMessage: 'invalid recipient phone',
        },
      });
      failed++;
      reminderIds.push(row.id);
      continue;
    }

    if (!row.booking) {
      await prisma.reminderLog.update({
        where: { id: row.id },
        data: {
          status: ReminderStatus.FAILED,
          errorMessage: 'missing booking context',
        },
      });
      failed++;
      reminderIds.push(row.id);
      continue;
    }

    const nowMs = Date.now();
    const lastSentMs = lastSentByUserMs.get(row.userId);
    if (lastSentMs !== undefined && nowMs - lastSentMs < RECIPIENT_THROTTLE_MS) {
      throttled++;
      continue;
    }

    try {
      const payload = buildLibraryTemplatePayload(row.type, {
        studentName: row.user.name,
        bookTitle: row.booking.bookCopy.book.title,
        pickupDeadline: row.booking.pickupDeadline,
        dueDate: row.booking.dueDate,
      });

      const { providerMessageId } = await sendTemplateMessage({
        to: normalizedPhone,
        templateName: payload.templateName,
        variables: payload.variables,
      });

      lastSentByUserMs.set(row.userId, Date.now());
      await prisma.reminderLog.update({
        where: { id: row.id },
        data: {
          status: ReminderStatus.SENT,
          sentAt: new Date(),
          providerMessageId,
          errorMessage: null,
        },
      });
      sent++;
      reminderIds.push(row.id);
    } catch (error) {
      await prisma.reminderLog.update({
        where: { id: row.id },
        data: {
          status: ReminderStatus.FAILED,
          errorMessage: toSafeShortError(error),
        },
      });
      failed++;
      reminderIds.push(row.id);
    }
  }

  return { sent, failed, throttled, reminderIds };
}

export function triggerDueRemindersNonBlocking(): void {
  if (!ENV.WHATSAPP_ENABLED) return;
  void processDueReminders()
    .then((result) => {
      if (result.reminderIds.length > 0) {
        console.log('[LibraryReminder] immediate dispatch', result);
      }
    })
    .catch((error) => {
      console.error(
        '[LibraryReminder] immediate dispatch failed:',
        error instanceof Error ? error.message : 'unknown error'
      );
    });
}
