/**
 * Authentication & Authorization Middleware
 *
 * Implements stateless JWT verification with strict audience separation:
 * - Normal users (`aud: 'user'`) signed with `JWT_SECRET`
 * - Admin users (`aud: 'admin'`) signed with `ADMIN_JWT_SECRET` (2h expiry)
 */

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { Role } from '@prisma/client';
import { ENV } from '../config/env.js';

export interface AuthenticatedUser {
  userId: string;
  idNumber: string;
  email: string;
  role: Role;
  name: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

/**
 * Verifies normal user JWT token (`aud: 'user'`).
 * Admin tokens signed with ADMIN_JWT_SECRET or aud='admin' are rejected.
 */
export const requireAuth = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Access denied. Bearer token missing in authorization header.',
    });
    return;
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, ENV.JWT_SECRET, {
      audience: 'user',
    }) as AuthenticatedUser;

    if (decoded.role === Role.ADMIN) {
      res.status(401).json({
        error: 'Invalid Token',
        message: 'Invalid token audience for this endpoint.',
      });
      return;
    }

    req.user = decoded;
    next();
  } catch {
    res.status(401).json({
      error: 'Invalid Token',
      message: 'Your session has expired or the token is invalid. Please sign in again.',
    });
  }
};

/**
 * Verifies Admin JWT token (`aud: 'admin'`, signed with `ADMIN_JWT_SECRET`).
 * Normal user tokens can never pass this middleware.
 */
export const requireAdmin = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Admin bearer token missing.',
    });
    return;
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, ENV.ADMIN_JWT_SECRET, {
      audience: 'admin',
    }) as AuthenticatedUser;

    if (decoded.role !== Role.ADMIN) {
      res.status(403).json({
        error: 'Forbidden',
        message: 'Admin privileges required.',
      });
      return;
    }

    req.user = decoded;
    next();
  } catch {
    res.status(401).json({
      error: 'Invalid Token',
      message: 'Admin session expired or invalid.',
    });
  }
};

/**
 * Role-Based Access Control (RBAC) middleware
 */
export const requireRole = (allowedRoles: Role[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized', message: 'Authentication required' });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        error: 'Forbidden',
        message: `Access denied. Requires one of roles: [${allowedRoles.join(', ')}]`,
      });
      return;
    }

    next();
  };
};
