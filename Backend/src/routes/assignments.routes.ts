/**
 * Coursework Assignment Route Handlers
 */

import { Router } from 'express';
import { getAssignments, submitAssignment } from '../controllers/assignments.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

export const assignmentsRouter = Router();

assignmentsRouter.get('/', requireAuth, getAssignments);
assignmentsRouter.post('/:id/submit', requireAuth, submitAssignment);

