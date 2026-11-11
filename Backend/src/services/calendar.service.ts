/**
 * Google Calendar & Academic Schedule Sync Service
 *
 * Enables students to synchronize IA examination dates and assignment deadlines
 * directly with Google Calendar on mobile phones, tablets, and laptops.
 *
 * Strategies:
 * 1. Instant Google Calendar Link: Creates a direct `https://calendar.google.com/calendar/render` URL.
 * 2. Standard iCalendar (.ics) Feed: RFC 5545 compliant calendar format compatible with Google Calendar, Apple Calendar, and Outlook.
 */

export interface CalendarEventPayload {
  title: string;
  description: string;
  location?: string;
  startDate: Date;
  endDate?: Date;
}

/**
 * Generates an instant, zero-setup Google Calendar URL.
 * When clicked by a student on their phone or laptop, it opens Google Calendar with the event pre-filled.
 */
export const generateGoogleCalendarLink = (event: CalendarEventPayload): string => {
  const formatTime = (d: Date): string => {
    return d.toISOString().replace(/-|:|\.\d\d\d/g, '');
  };

  const startFormatted = formatTime(event.startDate);
  // Default to 1-hour duration if end date is omitted
  const endFormatted = formatTime(event.endDate || new Date(event.startDate.getTime() + 60 * 60 * 1000));

  const baseUrl = 'https://calendar.google.com/calendar/render?action=TEMPLATE';
  const params = new URLSearchParams({
    text: event.title,
    details: event.description,
    location: event.location || 'JCET Hubballi Campus',
    dates: `${startFormatted}/${endFormatted}`,
  });

  return `${baseUrl}&${params.toString()}`;
};

/**
 * Generates an RFC 5545 `.ics` file content string for multiple events.
 */
export const generateIcsCalendarContent = (events: CalendarEventPayload[]): string => {
  const formatIcsDate = (d: Date): string => {
    return d.toISOString().replace(/-|:|\.\d\d\d/g, '');
  };

  let icsString = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//JCET Bridge//Academic Portal 2026//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:JCET Bridge Academic Schedule',
  ].join('\r\n');

  for (const ev of events) {
    const uid = `jcet_${Date.now()}_${Math.random().toString(36).substring(2, 8)}@jcet.ac.in`;
    const dtStart = formatIcsDate(ev.startDate);
    const dtEnd = formatIcsDate(ev.endDate || new Date(ev.startDate.getTime() + 60 * 60 * 1000));

    const eventBlock = [
      '\r\nBEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${formatIcsDate(new Date())}`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      `SUMMARY:${ev.title.replace(/\n/g, ' ')}`,
      `DESCRIPTION:${ev.description.replace(/\n/g, ' ')}`,
      `LOCATION:${ev.location || 'JCET Hubballi Campus'}`,
      'STATUS:CONFIRMED',
      'END:VEVENT',
    ].join('\r\n');

    icsString += eventBlock;
  }

  icsString += '\r\nEND:VCALENDAR';
  return icsString;
};

