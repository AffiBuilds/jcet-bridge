import { describe, expect, test } from 'vitest';
import { dueDateAfterDays, dueDateFromToday, extendDueDate } from './library-dates.js';

describe('library due date helpers', () => {
  test('sets the due time to the end of the day in Asia/Kolkata', () => {
    const dueDate = dueDateFromToday(new Date('2026-03-10T07:00:00.000Z'), 14);

    expect(dueDate.toISOString()).toBe('2026-03-24T18:29:59.999Z');
  });

  test('handles a month boundary', () => {
    const dueDate = dueDateAfterDays(new Date('2026-01-30T12:00:00.000Z'), 2);

    expect(dueDate.toISOString()).toBe('2026-02-01T18:29:59.999Z');
  });

  test('handles a year boundary when renewing', () => {
    const dueDate = extendDueDate(new Date('2026-12-30T12:00:00.000Z'), 2);

    expect(dueDate.toISOString()).toBe('2027-01-01T18:29:59.999Z');
  });
});
