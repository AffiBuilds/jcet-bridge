/** Academics routes for internal assessment scores. */

import { Router } from 'express';
import { getStudentIaScores } from '../controllers/academics.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

export const academicsRouter = Router();

academicsRouter.get('/ia-scores', requireAuth, getStudentIaScores);

