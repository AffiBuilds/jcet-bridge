/**
 * Authentication & Authorization Middleware
 *
 * Implements stateless JWT (JSON Web Token) verification:
 * - High-concurrency design: Verifies cryptographically in memory without querying PostgreSQL on every request.
 * - Allows 3,000+ simultaneous signed-in students to browse dashboards with 0 database bottlenecks.
 */

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { ENV } from '../config/env.js';

/**
 * Extended Express Request to carry authenticated user payload
 */
export interface AuthenticatedUser {
  userId: string;
  usnOrId: string;
  email: string;
  role: string;
  name: string;
  department: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

/**
 * Verifies JWT token present in the `Authorization: Bearer <token>` header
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
    const decoded = jwt.verify(token, ENV.JWT_SECRET) as AuthenticatedUser;
    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).json({
      error: 'Invalid Token',
      message: 'Your session has expired or the token is invalid. Please sign in again.',
    });
  }
};

/**
 * Role-Based Access Control (RBAC) middleware
 * Ensures only authorized roles (e.g. faculty, admin) can perform privileged actions
 */
export const requireRole = (allowedRoles: string[]) => {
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

