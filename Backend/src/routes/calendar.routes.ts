import { Router } from 'express';
import {
  exportAcademicCalendarController,
  getAcademicCalendarController,
  syncAcademicCalendarEventController,
} from '../controllers/calendar.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

export const calendarRouter = Router();

calendarRouter.get('/academic', requireAuth, getAcademicCalendarController);
calendarRouter.get('/export-ics', requireAuth, exportAcademicCalendarController);
calendarRouter.get('/sync-link', requireAuth, syncAcademicCalendarEventController);
