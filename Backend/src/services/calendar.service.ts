import type { AcademicCalendar, CalendarEvent } from '../data/academic-calendar.data.js';
import { source } from '../data/academic-calendar.data.js';

function incrementDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  const nextDate = new Date(Date.UTC(year, month - 1, day + 1));
  return nextDate.toISOString().slice(0, 10);
}

function formatIcsDate(date: string): string {
  return date.replace(/-/g, '');
}

function formatIcsDateTime(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function foldIcsLine(line: string): string {
  let folded = '';
  let lineBytes = 0;

  for (const character of line) {
    const characterBytes = Buffer.byteLength(character, 'utf8');
    if (lineBytes + characterBytes > 75) {
      folded += '\r\n ';
      lineBytes = 1;
    }
    folded += character;
    lineBytes += characterBytes;
  }

  return folded;
}

export function filterAcademicCalendarBySemester(
  calendar: AcademicCalendar,
  semester?: number
): AcademicCalendar {
  if (semester === undefined) return calendar;

  return {
    ...calendar,
    events: calendar.events.filter((event) => event.semesters.includes(semester)),
    semesters: calendar.semesters.filter((schedule) => schedule.semester === semester),
  };
}

export function generateGoogleCalendarLink(event: CalendarEvent): string {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${formatIcsDate(event.startDate)}/${formatIcsDate(incrementDate(event.endDate))}`,
    details: `Category: ${event.category}\nSource: ${source}`,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function generateIcsCalendarContent(
  events: CalendarEvent[],
  generatedAt = new Date()
): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//JCET Bridge//Academic Calendar 2026-27//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:JCET Academic Calendar 2026-27',
  ];

  for (const event of events) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${event.id}@jcet-bridge`,
      `DTSTAMP:${formatIcsDateTime(generatedAt)}`,
      `DTSTART;VALUE=DATE:${formatIcsDate(event.startDate)}`,
      `DTEND;VALUE=DATE:${formatIcsDate(incrementDate(event.endDate))}`,
      `SUMMARY:${escapeIcsText(event.title)}`,
      `CATEGORIES:${escapeIcsText(event.category)}`,
      `DESCRIPTION:${escapeIcsText(`Category: ${event.category}\nSource: ${source}`)}`,
      'TRANSP:TRANSPARENT',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
}
