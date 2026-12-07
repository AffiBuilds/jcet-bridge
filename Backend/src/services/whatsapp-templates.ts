import { ReminderType } from '@prisma/client';

const LIBRARY_TIME_ZONE = 'Asia/Kolkata';

export interface WhatsAppTemplatePayload {
  templateName: string;
  variables: string[];
}

export function formatIstShortDate(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: LIBRARY_TIME_ZONE,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).formatToParts(date);

  const map = new Map(parts.map((part) => [part.type, part.value]));
  const weekday = map.get('weekday') ?? '';
  const day = map.get('day') ?? '';
  const month = map.get('month') ?? '';
  return `${weekday}, ${day} ${month}`.trim();
}

export function buildLibraryTemplatePayload(
  type: ReminderType,
  params: {
    studentName: string;
    bookTitle: string;
    pickupDeadline?: Date | null;
    dueDate?: Date | null;
  }
): WhatsAppTemplatePayload {
  switch (type) {
    case ReminderType.BOOKING_CONFIRMATION: {
      if (!params.pickupDeadline) {
        throw new Error('pickupDeadline is required for BOOKING_CONFIRMATION.');
      }
      return {
        templateName: 'library_booking_confirmed',
        variables: [
          params.studentName,
          params.bookTitle,
          formatIstShortDate(params.pickupDeadline),
        ],
      };
    }

    case ReminderType.PICKUP_CONFIRMATION: {
      if (!params.dueDate) {
        throw new Error('dueDate is required for PICKUP_CONFIRMATION.');
      }
      return {
        templateName: 'library_book_collected',
        variables: [
          params.studentName,
          params.bookTitle,
          formatIstShortDate(params.dueDate),
        ],
      };
    }

    case ReminderType.RETURN_REMINDER: {
      if (!params.dueDate) {
        throw new Error('dueDate is required for RETURN_REMINDER.');
      }
      return {
        templateName: 'library_return_reminder',
        variables: [
          params.studentName,
          params.bookTitle,
          formatIstShortDate(params.dueDate),
        ],
      };
    }

    case ReminderType.OVERDUE_NOTICE: {
      if (!params.dueDate) {
        throw new Error('dueDate is required for OVERDUE_NOTICE.');
      }
      return {
        templateName: 'library_overdue_notice',
        variables: [
          params.studentName,
          params.bookTitle,
          formatIstShortDate(params.dueDate),
        ],
      };
    }
  }
}
