import type { AcademicCalendarEvent } from '../types/api';

export type CalendarSemesterFilter = 1 | 3 | 5 | 'all';

export function isPublishedCalendarSemester(
  semester: number | null | undefined
): semester is 1 | 3 | 5 {
  return semester === 1 || semester === 3 || semester === 5;
}

export function getTodayInKolkata(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const part = (type: 'year' | 'month' | 'day') =>
    parts.find((value) => value.type === type)?.value ?? '';

  return `${part('year')}-${part('month')}-${part('day')}`;
}

function calendarDayNumber(date: string): number {
  const [year, month, day] = date.split('-').map(Number);
  const adjustedYear = year - (month <= 2 ? 1 : 0);
  const era = Math.floor(adjustedYear / 400);
  const yearOfEra = adjustedYear - era * 400;
  const adjustedMonth = month + (month > 2 ? -3 : 9);
  const dayOfYear = Math.floor((153 * adjustedMonth + 2) / 5) + day - 1;
  const dayOfEra =
    yearOfEra * 365 +
    Math.floor(yearOfEra / 4) -
    Math.floor(yearOfEra / 100) +
    dayOfYear;

  return era * 146097 + dayOfEra;
}

export function daysBetweenCalendarDates(from: string, to: string): number {
  return calendarDayNumber(to) - calendarDayNumber(from);
}

export function getCalendarEventTiming(
  event: AcademicCalendarEvent,
  today: string
): string {
  if (event.endDate < today) return 'Done';
  if (event.startDate <= today && event.endDate >= today) {
    return event.startDate === event.endDate ? 'Today' : 'Happening now';
  }

  const daysUntil = daysBetweenCalendarDates(today, event.startDate);
  if (daysUntil === 1) return 'In 1 day';
  if (daysUntil === 0) return 'Today';
  return `In ${daysUntil} days`;
}

export function getUpcomingCalendarEvents(
  events: AcademicCalendarEvent[],
  semester: CalendarSemesterFilter,
  today: string,
  limit: number
): AcademicCalendarEvent[] {
  return events
    .filter(
      (event) =>
        event.endDate >= today &&
        (semester === 'all' || event.semesters.includes(semester))
    )
    .sort(
      (left, right) =>
        left.startDate.localeCompare(right.startDate) ||
        left.title.localeCompare(right.title)
    )
    .slice(0, limit);
}

export function formatAcademicDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  const monthName = new Intl.DateTimeFormat('en', { month: 'short' }).format(
    new Date(year, month - 1, 1)
  );
  return `${monthName} ${day}, ${year}`;
}

export function formatAcademicDateRange(startDate: string, endDate: string): string {
  return startDate === endDate
    ? formatAcademicDate(startDate)
    : `${formatAcademicDate(startDate)} – ${formatAcademicDate(endDate)}`;
}
