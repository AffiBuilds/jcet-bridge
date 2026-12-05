/**
 * Coursework Assignment Route Handlers
 */

import { Router } from 'express';
import { Role } from '@prisma/client';
import {
  createAssignment,
  getAssignments,
  submitAssignment,
} from '../controllers/assignments.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';
import { uploadRateLimiter } from '../middleware/traffic.middleware.js';
import { handleSingleFileUpload } from '../middleware/upload.middleware.js';

export const assignmentsRouter = Router();

assignmentsRouter.get('/', requireAuth, getAssignments);
assignmentsRouter.post(
  '/',
  requireAuth,
  requireRole([Role.LECTURER]),
  uploadRateLimiter,
  handleSingleFileUpload('file', false),
  createAssignment
);
assignmentsRouter.post(
  '/:id/submissions',
  requireAuth,
  requireRole([Role.STUDENT]),
  uploadRateLimiter,
  handleSingleFileUpload('file', true),
  submitAssignment
);
