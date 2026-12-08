import { describe, expect, test } from 'vitest';
import {
  BASE_ACADEMIC_EVENTS,
  getAcademicCalendar,
  SEMESTER_SCHEDULES,
} from './academic-calendar.data.js';

function isIsoCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

describe('academic calendar data', () => {
  test('contains exactly 35 base events with unique ids and valid date ranges', () => {
    expect(BASE_ACADEMIC_EVENTS).toHaveLength(35);
    expect(new Set(BASE_ACADEMIC_EVENTS.map((event) => event.id)).size).toBe(35);

    for (const event of BASE_ACADEMIC_EVENTS) {
      expect(isIsoCalendarDate(event.startDate)).toBe(true);
      expect(isIsoCalendarDate(event.endDate)).toBe(true);
      expect(event.endDate >= event.startDate).toBe(true);
      expect(event.semesters.every((semester) => [1, 3, 5].includes(semester))).toBe(true);
    }
  });

  test('uses the required calendar metadata and sorts all events by date and title', () => {
    const calendar = getAcademicCalendar();

    expect(calendar.academicYear).toBe('2026-27');
    expect(calendar.term).toBe('Odd semesters (1, 3, 5)');
    expect(calendar.source).toBe(
      'Academic Calendar issued by the Academic Co-ordinator and Principal, JCET Hubballi'
    );
    expect(calendar.events).toEqual(
      [...calendar.events].sort(
        (left, right) => {
          if (left.startDate !== right.startDate) {
            return left.startDate < right.startDate ? -1 : 1;
          }
          if (left.title === right.title) return 0;
          return left.title < right.title ? -1 : 1;
        }
      )
    );
    expect(new Set(calendar.events.map((event) => event.id)).size).toBe(calendar.events.length);
    expect(calendar.events.every((event) => event.semesters.length > 0)).toBe(true);
    expect(
      calendar.events.every(
        (event) =>
          isIsoCalendarDate(event.startDate) &&
          isIsoCalendarDate(event.endDate) &&
          event.endDate >= event.startDate &&
          event.semesters.every((semester) => [1, 3, 5].includes(semester))
      )
    ).toBe(true);
  });

  test('keeps each semester schedule in chronological order', () => {
    for (const schedule of SEMESTER_SCHEDULES) {
      const dates = [
        schedule.commencement,
        schedule.lastWorkingDay,
        schedule.theoryExam.start,
        schedule.theoryExam.end,
        schedule.practicalExam.start,
        schedule.practicalExam.end,
        schedule.evenSemesterCommencement,
      ];

      expect(dates.every(isIsoCalendarDate)).toBe(true);
      expect(schedule.commencement < schedule.lastWorkingDay).toBe(true);
      expect(schedule.lastWorkingDay < schedule.theoryExam.start).toBe(true);
      expect(schedule.theoryExam.start <= schedule.theoryExam.end).toBe(true);
      expect(schedule.theoryExam.end < schedule.practicalExam.start).toBe(true);
      expect(schedule.practicalExam.start <= schedule.practicalExam.end).toBe(true);
      expect(schedule.practicalExam.end < schedule.evenSemesterCommencement).toBe(true);
    }
  });

  test('uses source-confirmed commencement dates for semesters 3 and 5', () => {
    const semester3 = SEMESTER_SCHEDULES.find(({ semester }) => semester === 3);
    const semester5 = SEMESTER_SCHEDULES.find(({ semester }) => semester === 5);
    const semester3Event = BASE_ACADEMIC_EVENTS.find(
      ({ title }) => title === 'Commencement of 3rd Semester classes'
    );
    const semester5Event = BASE_ACADEMIC_EVENTS.find(
      ({ title }) => title === 'Commencement of 5th Semester classes'
    );

    expect(semester3?.commencement).toBe('2026-09-08');
    expect(semester5?.commencement).toBe('2026-09-07');
    expect(semester3Event?.startDate).toBe(semester3?.commencement);
    expect(semester3Event?.endDate).toBe(semester3?.commencement);
    expect(semester5Event?.startDate).toBe(semester5?.commencement);
    expect(semester5Event?.endDate).toBe(semester5?.commencement);
  });

  test('groups derived events for semesters with identical schedule dates', () => {
    const { events } = getAcademicCalendar();

    expect(
      events.find(
        (event) => event.title === 'Last working day' && event.startDate === '2026-12-30'
      )?.semesters
    ).toEqual([3, 5]);
    expect(
      events.find(
        (event) =>
          event.title === 'Theory exams' &&
          event.startDate === '2027-01-04' &&
          event.endDate === '2027-02-05'
      )?.semesters
    ).toEqual([3, 5]);
    expect(
      events.find(
        (event) =>
          event.title === 'Theory exams' &&
          event.startDate === '2027-01-04' &&
          event.endDate === '2027-01-30'
      )?.semesters
    ).toEqual([1]);
    expect(
      events.find(
        (event) => event.title === 'Practical exams' && event.startDate === '2027-02-08'
      )?.semesters
    ).toEqual([3, 5]);
    expect(
      events.find(
        (event) =>
          event.title === 'Even semester classes begin' && event.startDate === '2027-02-22'
      )?.semesters
    ).toEqual([3, 5]);
  });
});
