/**
 * Google Calendar & Schedule Export Routes
 */

import { Router, Request, Response } from 'express';
import { prisma } from '../config/db.js';
import {
  generateGoogleCalendarLink,
  generateIcsCalendarContent,
  CalendarEventPayload,
} from '../services/calendar.service.js';
import { requireAuth, AuthenticatedRequest } from '../middleware/auth.middleware.js';

export const calendarRouter = Router();

/**
 * Generate a One-Click Google Calendar URL for an assignment or exam
 * GET /api/calendar/sync-link?type=assignment&id=...
 */
calendarRouter.get(
  '/sync-link',
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { type, id } = req.query;

      if (!id || typeof id !== 'string') {
        res.status(400).json({ error: 'Validation Error', message: 'Item ID is required.' });
        return;
      }

      if (type === 'assignment') {
        const assignment = await prisma.assignment.findUnique({
          where: { id },
          include: { createdBy: { select: { name: true } } },
        });
        if (!assignment) {
          res.status(404).json({ error: 'Not Found', message: 'Assignment not found.' });
          return;
        }

        const calendarUrl = generateGoogleCalendarLink({
          title: `Assignment Due: ${assignment.title} (${assignment.subjectCode})`,
          description: `${assignment.description}\nLecturer: ${assignment.createdBy?.name || 'Faculty'}\nMax Marks: ${assignment.maxScore}`,
          startDate: new Date(assignment.dueDate),
        });

        res.status(200).json({ calendarUrl });
        return;
      }

      const defaultUrl = generateGoogleCalendarLink({
        title: 'JCET Bridge Academic Event',
        description: 'Scheduled academic activity on JCET Bridge portal.',
        startDate: new Date(),
      });

      res.status(200).json({ calendarUrl: defaultUrl });
    } catch (error: any) {
      res.status(500).json({ error: 'Server Error', message: error.message });
    }
  }
);

/**
 * Export full academic schedule as an RFC 5545 .ics file
 * GET /api/calendar/export-ics
 */
calendarRouter.get(
  '/export-ics',
  requireAuth,
  async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const assignments = await prisma.assignment.findMany({
        where: { dueDate: { gte: new Date() } },
        include: { createdBy: { select: { name: true } } },
        orderBy: { dueDate: 'asc' },
      });

      const events: CalendarEventPayload[] = assignments.map((a) => ({
        title: `Due: ${a.title} (${a.subjectCode})`,
        description: `${a.description} - Instructor: ${a.createdBy?.name || 'Faculty'}`,
        location: 'JCET Academic Portal',
        startDate: new Date(a.dueDate),
      }));

      events.push({
        title: 'IA-2 Continuous Internal Evaluation Exams',
        description: 'Second Internal Assessment examination for CSE students.',
        location: 'JCET Hubballi Campus Examination Halls',
        startDate: new Date('2026-11-16T09:30:00Z'),
        endDate: new Date('2026-11-16T12:30:00Z'),
      });

      const icsContent = generateIcsCalendarContent(events);

      res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="jcet_academic_schedule.ics"');
      res.send(icsContent);
    } catch (error: any) {
      res.status(500).json({ error: 'Server Error', message: error.message });
    }
  }
);
