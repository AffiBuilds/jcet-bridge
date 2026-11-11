/**
 * Internal Assessment Question Papers Route Handlers
 */

import { Router } from 'express';
import { getIaPapers } from '../controllers/resources.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

export const iaPapersRouter = Router();

iaPapersRouter.get('/', requireAuth, getIaPapers);

