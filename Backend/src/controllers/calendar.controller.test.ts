import { describe, expect, test, vi } from 'vitest';
import type { Request, Response } from 'express';
import { getAcademicCalendar } from '../data/academic-calendar.data.js';
import {
  exportAcademicCalendarController,
  getAcademicCalendarController,
  syncAcademicCalendarEventController,
} from './calendar.controller.js';

function createResponseMock() {
  return {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
    send: vi.fn().mockReturnThis(),
    setHeader: vi.fn().mockReturnThis(),
  } as unknown as Response & {
    status: ReturnType<typeof vi.fn>;
    json: ReturnType<typeof vi.fn>;
    send: ReturnType<typeof vi.fn>;
    setHeader: ReturnType<typeof vi.fn>;
  };
}

function createRequest(query: Record<string, unknown>): Request {
  return { query } as unknown as Request;
}

describe('calendar controller', () => {
  test('returns the academic calendar shape with events filtered by semester', () => {
    const response = createResponseMock();

    getAcademicCalendarController(createRequest({ semester: '3' }), response);

    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        academicYear: '2026-27',
        term: 'Odd semesters (1, 3, 5)',
        source: expect.any(String),
        semesters: [expect.objectContaining({ semester: 3 })],
        events: expect.arrayContaining([
          expect.objectContaining({ semesters: expect.arrayContaining([3]) }),
        ]),
      })
    );
    const payload = response.json.mock.calls[0][0];
    expect(payload.semesters).toHaveLength(1);
    expect(payload.events.every((event: { semesters: number[] }) => event.semesters.includes(3))).toBe(
      true
    );
  });

  test('rejects invalid semester query values', () => {
    for (const semester of ['0', '9', '3.5', 'abc']) {
      const response = createResponseMock();
      getAcademicCalendarController(createRequest({ semester }), response);
      expect(response.status).toHaveBeenCalledWith(400);
      expect(response.json).toHaveBeenCalledWith(
        expect.objectContaining({ error: 'Validation Error', message: expect.any(String) })
      );
    }
  });

  test('accepts each semester query from 1 through 8', () => {
    for (let semester = 1; semester <= 8; semester += 1) {
      const response = createResponseMock();
      getAcademicCalendarController(createRequest({ semester: String(semester) }), response);
      expect(response.status).toHaveBeenCalledWith(200);
      expect(response.json).toHaveBeenCalledWith(expect.objectContaining({ events: expect.any(Array) }));
    }
  });

  test('serves ICS with the requested semester filename', () => {
    const response = createResponseMock();

    exportAcademicCalendarController(createRequest({ semester: '1' }), response);

    expect(response.setHeader).toHaveBeenCalledWith('Content-Type', 'text/calendar; charset=utf-8');
    expect(response.setHeader).toHaveBeenCalledWith(
      'Content-Disposition',
      'attachment; filename="jcet-academic-calendar-sem-1.ics"'
    );
    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.send.mock.calls[0][0]).toContain('BEGIN:VCALENDAR\r\n');
  });

  test('uses the general ICS filename when no semester is supplied', () => {
    const response = createResponseMock();

    exportAcademicCalendarController(createRequest({}), response);

    expect(response.setHeader).toHaveBeenCalledWith(
      'Content-Disposition',
      'attachment; filename="jcet-academic-calendar.ics"'
    );
  });

  test('returns a Google template URL for known events and 404 for unknown ids', () => {
    const eventId = getAcademicCalendar().events[0].id;
    const response = createResponseMock();

    syncAcademicCalendarEventController(createRequest({ eventId }), response);

    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.json.mock.calls[0][0]).toMatchObject({
      url: expect.stringContaining('https://calendar.google.com/calendar/render?'),
    });

    const missingResponse = createResponseMock();
    syncAcademicCalendarEventController(
      createRequest({ eventId: 'unknown-academic-event' }),
      missingResponse
    );

    expect(missingResponse.status).toHaveBeenCalledWith(404);
    expect(missingResponse.json).toHaveBeenCalledWith({
      error: 'Not Found',
      message: 'Academic calendar event not found.',
    });
  });
});
