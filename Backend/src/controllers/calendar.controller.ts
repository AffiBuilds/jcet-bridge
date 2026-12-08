import { Request, Response } from 'express';
import { z } from 'zod';
import { getAcademicCalendar } from '../data/academic-calendar.data.js';
import {
  filterAcademicCalendarBySemester,
  generateGoogleCalendarLink,
  generateIcsCalendarContent,
} from '../services/calendar.service.js';

const semesterQuerySchema = z.object({
  semester: z.coerce.number().int().min(1).max(8).optional(),
});

const syncLinkQuerySchema = z.object({
  eventId: z.string().min(1),
});

function sendValidationError(res: Response, message: string): void {
  res.status(400).json({ error: 'Validation Error', message });
}

export function getAcademicCalendarController(req: Request, res: Response): void {
  const parsed = semesterQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    sendValidationError(
      res,
      parsed.error.issues[0]?.message ?? 'Semester must be an integer from 1 through 8.'
    );
    return;
  }

  const calendar = filterAcademicCalendarBySemester(
    getAcademicCalendar(),
    parsed.data.semester
  );
  res.status(200).json(calendar);
}

export function exportAcademicCalendarController(req: Request, res: Response): void {
  const parsed = semesterQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    sendValidationError(
      res,
      parsed.error.issues[0]?.message ?? 'Semester must be an integer from 1 through 8.'
    );
    return;
  }

  const calendar = filterAcademicCalendarBySemester(
    getAcademicCalendar(),
    parsed.data.semester
  );
  const icsContent = generateIcsCalendarContent(calendar.events);
  const filename = parsed.data.semester
    ? `jcet-academic-calendar-sem-${parsed.data.semester}.ics`
    : 'jcet-academic-calendar.ics';

  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.status(200).send(icsContent);
}

export function syncAcademicCalendarEventController(req: Request, res: Response): void {
  const parsed = syncLinkQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    sendValidationError(res, parsed.error.issues[0]?.message ?? 'eventId is required.');
    return;
  }

  const event = getAcademicCalendar().events.find(({ id }) => id === parsed.data.eventId);
  if (!event) {
    res.status(404).json({
      error: 'Not Found',
      message: 'Academic calendar event not found.',
    });
    return;
  }

  res.status(200).json({ url: generateGoogleCalendarLink(event) });
}
