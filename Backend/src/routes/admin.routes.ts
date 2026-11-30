/**
 * Admin Route Handlers (Isolated Admin Auth & User Approval)
 */

import { Router } from 'express';
import {
  adminLogin,
  approveUser,
  getPendingUsers,
  rejectUser,
} from '../controllers/admin.controller.js';
import { requireAdmin } from '../middleware/auth.middleware.js';
import { authTrafficLimiter } from '../middleware/traffic.middleware.js';

export const adminRouter = Router();

// Isolated admin login
adminRouter.post('/auth/login', authTrafficLimiter, adminLogin);

// Admin-only user approval endpoints
adminRouter.get('/users/pending', requireAdmin, getPendingUsers);
adminRouter.post('/users/:id/approve', requireAdmin, approveUser);
adminRouter.post('/users/:id/reject', requireAdmin, rejectUser);
