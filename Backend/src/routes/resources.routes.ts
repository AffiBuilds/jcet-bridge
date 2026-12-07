/**
 * Academic Resources & Notes Route Handlers
 */

import { Router } from 'express';
import { Role } from '@prisma/client';
import { createResource, getResources } from '../controllers/resources.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';
import { uploadRateLimiter } from '../middleware/traffic.middleware.js';
import { handleSingleFileUpload } from '../middleware/upload.middleware.js';

export const resourcesRouter = Router();

resourcesRouter.get('/', requireAuth, getResources);
resourcesRouter.post(
  '/',
  requireAuth,
  requireRole([Role.STUDENT, Role.LECTURER]),
  uploadRateLimiter,
  handleSingleFileUpload('file', true),
  createResource
);
