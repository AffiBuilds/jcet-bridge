/**
 * Central API Router Index
 *
 * Consolidates all modular REST endpoints under the `/api` namespace:
 * - Health Check & Uptime Telemetry
 * - Authentication & User Management (Tuned for 3,000-user traffic bursts)
 * - Academic Track Record (Attendance & IA Marks)
 * - Coursework Assignments & Submissions
 * - Academic Resources & Past IA Question Papers
 * - Official Campus Announcements & Real-Time Socket.io Alerts
 * - Cloudinary File Uploads
 * - Google Calendar & .ics Schedule Sync
 * - Local RAG & Ollama AI Academic Assistant
 */

import { Router } from 'express';
import { healthRouter } from './health.routes.js';
import { authRouter } from './auth.routes.js';
import { academicsRouter } from './academics.routes.js';
import { assignmentsRouter } from './assignments.routes.js';
import { resourcesRouter } from './resources.routes.js';
import { iaPapersRouter } from './iaPapers.routes.js';
import { announcementsRouter } from './announcements.routes.js';
import { uploadRouter } from './upload.routes.js';
import { calendarRouter } from './calendar.routes.js';
import { ragRouter } from './rag.routes.js';

export const rootApiRouter = Router();

// 1. Health check & uptime telemetry
rootApiRouter.use('/health', healthRouter);

// 2. Authentication & User Management (rate-limited for 3,000 users)
rootApiRouter.use('/auth', authRouter);

// 3. Academic Track Record (Attendance & IA Scores)
rootApiRouter.use('/academics', academicsRouter);

// 4. Coursework Assignments & Submissions
rootApiRouter.use('/assignments', assignmentsRouter);

// 5. Academic Resources, Lecture Notes & Lab Manuals
rootApiRouter.use('/resources', resourcesRouter);

// 6. IA Question Papers Archive
rootApiRouter.use('/ia-papers', iaPapersRouter);

// 7. Official Campus Announcements & Live Alerts
rootApiRouter.use('/announcements', announcementsRouter);

// 8. Cloudinary Document & Media Uploads
rootApiRouter.use('/upload', uploadRouter);

// 9. Google Calendar & .ics Schedule Sync
rootApiRouter.use('/calendar', calendarRouter);

// 10. Local RAG & Ollama Academic Assistant
rootApiRouter.use('/ai', ragRouter);
