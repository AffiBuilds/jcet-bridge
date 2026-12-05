import { Router } from 'express';
import { getSubjects } from '../controllers/subjects.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

export const subjectsRouter = Router();

subjectsRouter.get('/', requireAuth, getSubjects);
