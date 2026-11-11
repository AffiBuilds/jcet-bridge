/**
 * Campus Announcements Route Handlers
 */

import { Router } from 'express';
import { getAnnouncements, createAnnouncement } from '../controllers/announcements.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';

export const announcementsRouter = Router();

// Publicly viewable by signed-in students
announcementsRouter.get('/', requireAuth, getAnnouncements);

// Publishing restricted to faculty and admin roles
announcementsRouter.post('/', requireAuth, requireRole(['faculty', 'admin']), createAnnouncement);

