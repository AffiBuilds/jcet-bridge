import { describe, expect, test, vi } from 'vitest';

vi.mock('../config/db.js', () => ({
  prisma: {},
}));

import { subjectsQuerySchema } from './subjects.controller.js';

describe('subjectsQuerySchema', () => {
  test('accepts omitted semester', () => {
    const parsed = subjectsQuerySchema.safeParse({});
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.semester).toBeUndefined();
    }
  });

  test('accepts valid semesters 1 through 8', () => {
    for (let sem = 1; sem <= 8; sem++) {
      const parsed = subjectsQuerySchema.safeParse({ semester: String(sem) });
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.semester).toBe(sem);
      }
    }
  });

  test('rejects out-of-range semesters (0 and 9)', () => {
    expect(subjectsQuerySchema.safeParse({ semester: '0' }).success).toBe(false);
    expect(subjectsQuerySchema.safeParse({ semester: '9' }).success).toBe(false);
  });

  test('rejects non-numeric or fractional semesters', () => {
    expect(subjectsQuerySchema.safeParse({ semester: 'abc' }).success).toBe(false);
    expect(subjectsQuerySchema.safeParse({ semester: '3.5' }).success).toBe(false);
  });
});
