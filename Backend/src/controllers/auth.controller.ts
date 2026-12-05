/**
 * Authentication Controller (Normal Users: STUDENT, LECTURER, LIBRARIAN)
 *
 * - Validates inputs with Zod schemas from config/identity.ts
 * - STUDENT accounts are auto-approved and derive admissionYear from USN
 * - LECTURER & LIBRARIAN accounts start with isApproved=false until ADMIN approves
 * - ADMIN accounts cannot register here and cannot log in via /api/auth/login
 */

import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Role } from '@prisma/client';
import { prisma } from '../config/db.js';
import { ENV } from '../config/env.js';
import {
  ADMIN_ID_REGEX,
  deriveAdmissionYear,
  loginSchema,
  registerSchema,
  verifyStaffSignupCode,
} from '../config/identity.js';
import { AuthenticatedRequest } from '../middleware/auth.middleware.js';

/**
 * Register a new STUDENT, LECTURER, or LIBRARIAN
 * POST /api/auth/register
 */
export const registerUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Validation Error',
        message: parsed.error.issues[0]?.message || 'Invalid registration payload.',
        issues: parsed.error.issues,
      });
      return;
    }

    const data = parsed.data;

    if (
      data.role === 'LECTURER' &&
      !verifyStaffSignupCode(data.staffCode, ENV.STAFF_SIGNUP_CODE)
    ) {
      res.status(403).json({
        error: 'Forbidden',
        message: 'Invalid staff access code.',
      });
      return;
    }

    // Check for duplicate accounts
    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ idNumber: data.idNumber }, { email: data.email }],
      },
      select: { id: true, idNumber: true, email: true },
    });

    if (existing) {
      res.status(409).json({
        error: 'Conflict',
        message:
          existing.idNumber === data.idNumber
            ? `An account with ID ${data.idNumber} already exists.`
            : `An account with email ${data.email} already exists.`,
      });
      return;
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const isStudent = data.role === 'STUDENT';
    const isApproved = data.role === 'STUDENT' || data.role === 'LECTURER';
    const admissionYear = isStudent ? deriveAdmissionYear(data.idNumber) : null;

    const newUser = await prisma.user.create({
      data: {
        idNumber: data.idNumber,
        email: data.email,
        passwordHash,
        name: data.name,
        role: data.role as Role,
        isApproved, // Students auto-approved; Lecturers approved with valid staffCode; Librarians require admin approval
        isActive: true,
        semester: isStudent ? data.semester : null,
        section: isStudent ? data.section : null,
        admissionYear,
        phone: data.phone || null,
      },
    });

    // Only issue a session token if the account is already approved (STUDENT)
    if (!newUser.isApproved) {
      res.status(201).json({
        message: 'Registration submitted. Your account is pending administrator approval.',
        user: {
          id: newUser.id,
          idNumber: newUser.idNumber,
          name: newUser.name,
          email: newUser.email,
          role: newUser.role,
          isApproved: newUser.isApproved,
        },
      });
      return;
    }

    const token = jwt.sign(
      {
        userId: newUser.id,
        idNumber: newUser.idNumber,
        email: newUser.email,
        role: newUser.role,
        name: newUser.name,
      },
      ENV.JWT_SECRET,
      { expiresIn: '7d', audience: 'user' }
    );

    res.status(201).json({
      message: 'Account registered successfully.',
      token,
      user: {
        id: newUser.id,
        idNumber: newUser.idNumber,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        semester: newUser.semester,
        section: newUser.section,
        admissionYear: newUser.admissionYear,
        isApproved: newUser.isApproved,
        isActive: newUser.isActive,
      },
    });
  } catch (error: any) {
    console.error('Registration Error:', error);
    res.status(500).json({ error: 'Server Error', message: error.message });
  }
};

/**
 * Sign In for STUDENT, LECTURER, and LIBRARIAN
 * Rejects ADMIN-format IDs and ADMIN-role accounts with generic error.
 * POST /api/auth/login
 */
export const loginUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Validation Error',
        message: parsed.error.issues[0]?.message || 'Invalid login payload.',
      });
      return;
    }

    const { idNumber, password } = parsed.data;
    const upperId = idNumber.toUpperCase();

    // Reject ADMIN-format IDs on the normal login route
    if (ADMIN_ID_REGEX.test(upperId)) {
      res.status(401).json({
        error: 'Authentication Failed',
        message: 'Invalid credentials.',
      });
      return;
    }

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ idNumber: upperId }, { email: idNumber.toLowerCase() }],
      },
    });

    // Reject missing user or ADMIN-role account with identical generic error
    if (!user || user.role === Role.ADMIN) {
      res.status(401).json({
        error: 'Authentication Failed',
        message: 'Invalid credentials.',
      });
      return;
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      res.status(401).json({
        error: 'Authentication Failed',
        message: 'Invalid credentials.',
      });
      return;
    }

    if (!user.isActive) {
      res.status(403).json({
        error: 'Account Inactive',
        message: 'Your account is deactivated. Please contact your college administrator.',
      });
      return;
    }

    if (!user.isApproved) {
      res.status(403).json({
        error: 'Approval Pending',
        message: 'Your account is awaiting administrative approval.',
      });
      return;
    }

    await prisma.user
      .update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      })
      .catch((err) => console.warn('Failed to update lastLoginAt:', err));

    const token = jwt.sign(
      {
        userId: user.id,
        idNumber: user.idNumber,
        email: user.email,
        role: user.role,
        name: user.name,
      },
      ENV.JWT_SECRET,
      { expiresIn: '7d', audience: 'user' }
    );

    res.status(200).json({
      message: 'Logged in successfully.',
      token,
      user: {
        id: user.id,
        idNumber: user.idNumber,
        name: user.name,
        email: user.email,
        role: user.role,
        semester: user.semester,
        section: user.section,
        admissionYear: user.admissionYear,
        phone: user.phone,
        avatarUrl: user.avatarUrl,
        isApproved: user.isApproved,
        isActive: user.isActive,
      },
    });
  } catch (error: any) {
    console.error('Login Error:', error);
    res.status(500).json({ error: 'Server Error', message: error.message });
  }
};

/**
 * Fetch Current Authenticated User Profile
 * GET /api/auth/me
 */
export const getCurrentUser = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized', message: 'No authenticated user found' });
      return;
    }

    const profile = await prisma.user.findUnique({
      where: { id: req.user.userId },
      select: {
        id: true,
        idNumber: true,
        name: true,
        email: true,
        role: true,
        semester: true,
        section: true,
        admissionYear: true,
        phone: true,
        avatarUrl: true,
        isApproved: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });

    if (!profile) {
      res.status(404).json({ error: 'Not Found', message: 'User profile does not exist.' });
      return;
    }

    res.status(200).json({ user: profile });
  } catch (error: any) {
    res.status(500).json({ error: 'Server Error', message: error.message });
  }
};
