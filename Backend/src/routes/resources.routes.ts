/**
 * Academic Resources & Notes Route Handlers
 */

import { Router } from 'express';
import { getResources } from '../controllers/resources.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

export const resourcesRouter = Router();

resourcesRouter.get('/', requireAuth, getResources);

