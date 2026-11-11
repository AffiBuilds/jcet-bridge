/**
 * Academics Routes (Attendance & IA Scores)
 */

import { Router } from 'express';
import { getStudentAttendance, getStudentIaScores } from '../controllers/academics.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

export const academicsRouter = Router();

// Student-accessible routes
academicsRouter.get('/attendance', requireAuth, getStudentAttendance);
academicsRouter.get('/ia-scores', requireAuth, getStudentIaScores);

