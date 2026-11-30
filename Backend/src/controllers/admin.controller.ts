/**
 * Admin Controller
 *
 * Handles isolated admin authentication (aud: 'admin', 2h expiry)
 * and user approval / rejection workflows with AdminAuditLog tracking.
 */

import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Role } from '@prisma/client';
import { prisma } from '../config/db.js';
import { ENV } from '../config/env.js';
import { adminLoginSchema } from '../config/identity.js';
import { AuthenticatedRequest } from '../middleware/auth.middleware.js';

/**
 * Admin Login
 * POST /api/admin/auth/login
 */
export const adminLogin = async (req: Request, res: Response): Promise<void> => {
  try {
    const parsed = adminLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(401).json({
        error: 'Authentication Failed',
        message: 'Invalid credentials.',
      });
      return;
    }

    const { idNumber, password } = parsed.data;

    const admin = await prisma.user.findUnique({
      where: { idNumber },
    });

    if (!admin || admin.role !== Role.ADMIN) {
      res.status(401).json({
        error: 'Authentication Failed',
        message: 'Invalid credentials.',
      });
      return;
    }

    const isPasswordValid = await bcrypt.compare(password, admin.passwordHash);
    if (!isPasswordValid) {
      res.status(401).json({
        error: 'Authentication Failed',
        message: 'Invalid credentials.',
      });
      return;
    }

    if (!admin.isActive || !admin.isApproved) {
      res.status(403).json({
        error: 'Forbidden',
        message: 'Admin account is inactive or unapproved.',
      });
      return;
    }

    await prisma.user.update({
      where: { id: admin.id },
      data: { lastLoginAt: new Date() },
    });

    await prisma.adminAuditLog.create({
      data: {
        adminId: admin.id,
        action: 'ADMIN_LOGIN',
        ip: req.ip,
      },
    });

    const token = jwt.sign(
      {
        userId: admin.id,
        idNumber: admin.idNumber,
        email: admin.email,
        role: admin.role,
        name: admin.name,
      },
      ENV.ADMIN_JWT_SECRET,
      { expiresIn: '2h', audience: 'admin' }
    );

    res.status(200).json({
      message: 'Admin authenticated successfully.',
      token,
      admin: {
        id: admin.id,
        idNumber: admin.idNumber,
        name: admin.name,
        email: admin.email,
        role: admin.role,
      },
    });
  } catch (error: any) {
    console.error('Admin Login Error:', error);
    res.status(500).json({ error: 'Server Error', message: error.message });
  }
};

/**
 * List Pending User Approvals (LECTURER / LIBRARIAN)
 * GET /api/admin/users/pending
 */
export const getPendingUsers = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const adminId = req.user?.userId;
    if (!adminId) {
      res.status(401).json({ error: 'Unauthorized', message: 'Admin context missing.' });
      return;
    }

    const pendingUsers = await prisma.user.findMany({
      where: {
        isApproved: false,
        isActive: true,
        role: { in: [Role.LECTURER, Role.LIBRARIAN] },
      },
      select: {
        id: true,
        idNumber: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    await prisma.adminAuditLog.create({
      data: {
        adminId,
        action: 'VIEW_PENDING_USERS',
        metadata: { count: pendingUsers.length },
        ip: req.ip,
      },
    });

    res.status(200).json({ users: pendingUsers });
  } catch (error: any) {
    console.error('Get pending users error:', error);
    res.status(500).json({ error: 'Server Error', message: error.message });
  }
};

/**
 * Approve a Pending User
 * POST /api/admin/users/:id/approve
 */
export const approveUser = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const adminId = req.user?.userId;
    const { id } = req.params;

    if (!adminId) {
      res.status(401).json({ error: 'Unauthorized', message: 'Admin context missing.' });
      return;
    }

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) {
      res.status(404).json({ error: 'Not Found', message: 'User not found.' });
      return;
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        isApproved: true,
        approvedById: adminId,
        approvedAt: new Date(),
      },
      select: {
        id: true,
        idNumber: true,
        name: true,
        role: true,
        isApproved: true,
        approvedAt: true,
      },
    });

    await prisma.adminAuditLog.create({
      data: {
        adminId,
        action: 'APPROVE_USER',
        targetType: 'User',
        targetId: id,
        metadata: { idNumber: target.idNumber, role: target.role },
        ip: req.ip,
      },
    });

    res.status(200).json({ message: 'User approved successfully.', user: updated });
  } catch (error: any) {
    console.error('Approve user error:', error);
    res.status(500).json({ error: 'Server Error', message: error.message });
  }
};

/**
 * Reject a Pending User
 * POST /api/admin/users/:id/reject
 */
export const rejectUser = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const adminId = req.user?.userId;
    const { id } = req.params;
    const { reason } = req.body || {};

    if (!adminId) {
      res.status(401).json({ error: 'Unauthorized', message: 'Admin context missing.' });
      return;
    }

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) {
      res.status(404).json({ error: 'Not Found', message: 'User not found.' });
      return;
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        isApproved: false,
        isActive: false,
      },
      select: {
        id: true,
        idNumber: true,
        name: true,
        role: true,
        isApproved: true,
        isActive: true,
      },
    });

    await prisma.adminAuditLog.create({
      data: {
        adminId,
        action: 'REJECT_USER',
        targetType: 'User',
        targetId: id,
        metadata: { idNumber: target.idNumber, role: target.role, reason: reason || null },
        ip: req.ip,
      },
    });

    res.status(200).json({ message: 'User rejected and deactivated.', user: updated });
  } catch (error: any) {
    console.error('Reject user error:', error);
    res.status(500).json({ error: 'Server Error', message: error.message });
  }
};
