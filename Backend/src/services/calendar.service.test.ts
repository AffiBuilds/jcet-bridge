import { describe, expect, test } from 'vitest';
import {
  getAcademicCalendar,
  source,
} from '../data/academic-calendar.data.js';
import {
  filterAcademicCalendarBySemester,
  generateGoogleCalendarLink,
  generateIcsCalendarContent,
} from './calendar.service.js';

describe('calendar service', () => {
  test('filters events and semester schedules by semester', () => {
    const calendar = filterAcademicCalendarBySemester(getAcademicCalendar(), 3);

    expect(calendar.semesters.map((schedule) => schedule.semester)).toEqual([3]);
    expect(calendar.events.length).toBeGreaterThan(0);
    expect(calendar.events.every((event) => event.semesters.includes(3))).toBe(true);
    expect(filterAcademicCalendarBySemester(getAcademicCalendar(), 8).events).toEqual([]);
    expect(filterAcademicCalendarBySemester(getAcademicCalendar()).events).toHaveLength(
      getAcademicCalendar().events.length
    );
  });

  test('writes all-day events with stable UIDs and exclusive end dates', () => {
    const calendar = getAcademicCalendar();
    const oneDayEvent = calendar.events.find((event) => event.title === 'Independence Day');
    const threeDayEvent = calendar.events.find((event) => event.title === 'Project Phase Review 1');
    expect(oneDayEvent).toBeDefined();
    expect(threeDayEvent).toBeDefined();

    const content = generateIcsCalendarContent([oneDayEvent!, threeDayEvent!], new Date('2026-10-01T12:00:00.000Z'));

    expect(content).toContain(`UID:${oneDayEvent!.id}@jcet-bridge\r\n`);
    expect(content).toContain('DTSTAMP:20261001T120000Z\r\n');
    expect(content).toContain('DTSTART;VALUE=DATE:20260815\r\n');
    expect(content).toContain('DTEND;VALUE=DATE:20260816\r\n');
    expect(content).toContain('DTSTART;VALUE=DATE:20261007\r\n');
    expect(content).toContain('DTEND;VALUE=DATE:20261010\r\n');
    expect(content).toContain('X-WR-CALNAME:JCET Academic Calendar 2026-27\r\n');
    expect(content).toContain('PRODID:-//JCET Bridge//Academic Calendar 2026-27//EN\r\n');
    expect(content).toContain('TRANSP:TRANSPARENT\r\n');
    expect(content).toContain('CATEGORIES:HOLIDAY\r\n');
  });

  test('escapes iCalendar text and folds lines at no more than 75 UTF-8 octets', () => {
    const event = {
      id: 'folding-test',
      title: `Comma, semicolon; line\nbreak ${'é'.repeat(45)}`,
      category: 'COLLEGE_ACTIVITY' as const,
      startDate: '2026-10-01',
      endDate: '2026-10-01',
      semesters: [1],
    };
    const content = generateIcsCalendarContent([event]);
    const physicalLines = content.split('\r\n').filter(Boolean);

    expect(content).toContain('SUMMARY:Comma\\, semicolon\\; line\\nbreak');
    expect(physicalLines.some((line) => line.startsWith(' '))).toBe(true);
    expect(physicalLines.every((line) => Buffer.byteLength(line, 'utf8') <= 75)).toBe(true);
    expect(content.replace(/\r\n/g, '')).not.toContain('\n');
    expect(content.endsWith('\r\n')).toBe(true);
  });

  test('creates an all-day Google Calendar template link with category and source details', () => {
    const event = getAcademicCalendar().events.find((item) => item.title === 'Independence Day');
    expect(event).toBeDefined();

    const url = new URL(generateGoogleCalendarLink(event!));

    expect(url.origin).toBe('https://calendar.google.com');
    expect(url.pathname).toBe('/calendar/render');
    expect(url.searchParams.get('action')).toBe('TEMPLATE');
    expect(url.searchParams.get('text')).toBe('Independence Day');
    expect(url.searchParams.get('dates')).toBe('20260815/20260816');
    expect(url.searchParams.get('details')).toBe(`Category: HOLIDAY\nSource: ${source}`);
  });
});
