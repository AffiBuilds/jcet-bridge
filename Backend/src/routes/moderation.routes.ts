import { Router } from 'express';
import { Role } from '@prisma/client';
import {
  approveModerationItem,
  getPendingModeration,
  rejectModerationItem,
} from '../controllers/moderation.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';

export const moderationRouter = Router();

moderationRouter.use(requireAuth, requireRole([Role.LECTURER]));

moderationRouter.get('/pending', getPendingModeration);
moderationRouter.post('/:kind/:id/approve', approveModerationItem);
moderationRouter.post('/:kind/:id/reject', rejectModerationItem);
