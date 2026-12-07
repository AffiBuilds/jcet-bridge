import crypto from 'node:crypto';
import { z } from 'zod';
import { ENV } from './env.js';

/**
 * Identity Format Rules:
 * - STUDENT: ^2JH\d{2}CS\d{3}$ (e.g. 2JH24CS001). "JH" (college) & "CS" (branch) mandatory.
 * - LECTURER: env LECTURER_ID_REGEX, default ^JCET-FAC-\d{3}$ (PLACEHOLDER)
 * - LIBRARIAN: env LIBRARIAN_ID_REGEX, default ^JCET-LIB-\d{3}$ (PLACEHOLDER)
 * - ADMIN: fixed ^JCET-ADM-\d{3}$
 */

export const STUDENT_ID_REGEX = /^2JH\d{2}CS\d{3}$/;
export const LECTURER_ID_REGEX = new RegExp(ENV.LECTURER_ID_REGEX);
export const LIBRARIAN_ID_REGEX = new RegExp(ENV.LIBRARIAN_ID_REGEX);
export const ADMIN_ID_REGEX = /^JCET-ADM-\d{3}$/;

/**
 * Extracts admissionYear from a validated student USN (e.g. "2JH24CS001" -> 2024).
 * Digits 4-5 (1-indexed) correspond to index 3..5 in 0-indexed string.
 */
export function deriveAdmissionYear(usn: string): number {
  const twoDigitYear = parseInt(usn.slice(3, 5), 10);
  return 2000 + twoDigitYear;
}

export const registerSchema = z
  .object({
    idNumber: z.string().trim().min(1, 'ID number is required').transform((v) => v.toUpperCase()),
    email: z.string().trim().email('Invalid email address').transform((v) => v.toLowerCase()),
    password: z.string().min(8, 'Password must be at least 8 characters long'),
    name: z.string().trim().min(2, 'Full name must be at least 2 characters'),
    role: z.enum(['STUDENT', 'LECTURER', 'LIBRARIAN']).default('STUDENT'),
    semester: z.coerce.number().int().min(1).max(8).optional(),
    section: z.string().trim().max(5).transform((v) => v.toUpperCase()).optional(),
    phone: z.string().trim().max(20).optional(),
    staffCode: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.role === 'STUDENT') {
      if (!STUDENT_ID_REGEX.test(data.idNumber)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['idNumber'],
          message: 'Invalid Student USN. Expected format: 2JHYYCSNNN (e.g., 2JH24CS001).',
        });
      }
      if (data.semester === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['semester'],
          message: 'Semester (1-8) is required for student registration.',
        });
      }
    } else if (data.role === 'LECTURER') {
      if (!LECTURER_ID_REGEX.test(data.idNumber)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['idNumber'],
          message: `Invalid Lecturer work ID. Expected pattern: ${ENV.LECTURER_ID_REGEX}`,
        });
      }
    } else if (data.role === 'LIBRARIAN') {
      if (!LIBRARIAN_ID_REGEX.test(data.idNumber)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['idNumber'],
          message: `Invalid Librarian staff ID. Expected pattern: ${ENV.LIBRARIAN_ID_REGEX}`,
        });
      }
    }
  });

export const loginSchema = z.object({
  idNumber: z.string().trim().min(1, 'ID number or email is required'),
  password: z.string().min(1, 'Password is required'),
});

export const adminLoginSchema = z.object({
  idNumber: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine((v) => ADMIN_ID_REGEX.test(v), {
      message: 'Invalid admin credentials.',
    }),
  password: z.string().min(1, 'Password is required'),
});

function verifySignupCode(provided: string | undefined, expected: string): boolean {
  const providedDigest = crypto
    .createHash('sha256')
    .update(provided ?? '', 'utf8')
    .digest();
  const expectedDigest = crypto.createHash('sha256').update(expected, 'utf8').digest();
  const matches = crypto.timingSafeEqual(providedDigest, expectedDigest);
  return Boolean(provided) && Boolean(expected) && matches;
}

export function verifyStaffSignupCode(
  provided: string | undefined,
  expected: string
): boolean {
  return verifySignupCode(provided, expected);
}

export function verifyLibrarianSignupCode(
  provided: string | undefined,
  expected: string
): boolean {
  return verifySignupCode(provided, expected);
}
