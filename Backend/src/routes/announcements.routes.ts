/**
 * Campus Announcements Route Handlers
 */

import { Router } from 'express';
import { Role } from '@prisma/client';
import { getAnnouncements, createAnnouncement } from '../controllers/announcements.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';

export const announcementsRouter = Router();

// Viewable by signed-in users
announcementsRouter.get('/', requireAuth, getAnnouncements);

// Publishing restricted to LECTURER role on normal user routes (ADMIN uses isolated aud:'admin' tokens)
announcementsRouter.post(
  '/',
  requireAuth,
  requireRole([Role.LECTURER]),
  createAnnouncement
);
