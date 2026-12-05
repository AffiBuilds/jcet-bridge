import { describe, expect, test, vi } from 'vitest';

vi.mock('./env.js', () => ({
  ENV: {
    LECTURER_ID_REGEX: '^JCET-FAC-\\d{3}$',
    LIBRARIAN_ID_REGEX: '^JCET-LIB-\\d{3}$',
    STAFF_SIGNUP_CODE: 'test-staff-code-1234',
  },
}));

import { verifyStaffSignupCode } from './identity.js';

describe('verifyStaffSignupCode', () => {
  const expected = 'test-staff-code-1234';

  test('returns true for exact matching code', () => {
    expect(verifyStaffSignupCode('test-staff-code-1234', expected)).toBe(true);
  });

  test('returns false for wrong code of same length', () => {
    expect(verifyStaffSignupCode('test-staff-code-9999', expected)).toBe(false);
  });

  test('returns false when code is missing or empty', () => {
    expect(verifyStaffSignupCode(undefined, expected)).toBe(false);
    expect(verifyStaffSignupCode('', expected)).toBe(false);
  });

  test('returns false safely for different length codes', () => {
    expect(verifyStaffSignupCode('short', expected)).toBe(false);
    expect(verifyStaffSignupCode(`${expected}-extra-chars`, expected)).toBe(false);
  });
});
