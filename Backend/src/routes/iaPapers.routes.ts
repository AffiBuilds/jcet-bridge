/**
 * Examination Papers Route Handlers
 */

import { Router } from 'express';
import { Role } from '@prisma/client';
import { createPaper, getIaPapers } from '../controllers/resources.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';
import { uploadRateLimiter } from '../middleware/traffic.middleware.js';
import { handleSingleFileUpload } from '../middleware/upload.middleware.js';

export const iaPapersRouter = Router();

iaPapersRouter.get('/', requireAuth, getIaPapers);
iaPapersRouter.post(
  '/',
  requireAuth,
  requireRole([Role.STUDENT, Role.LECTURER]),
  uploadRateLimiter,
  handleSingleFileUpload('file', true),
  createPaper
);
