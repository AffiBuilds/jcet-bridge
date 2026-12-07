/**
 * Central API Router Index
 */

import { Router } from 'express';
import { healthRouter } from './health.routes.js';
import { authRouter } from './auth.routes.js';
import { adminRouter } from './admin.routes.js';
import { academicsRouter } from './academics.routes.js';
import { assignmentsRouter } from './assignments.routes.js';
import { resourcesRouter } from './resources.routes.js';
import { iaPapersRouter } from './iaPapers.routes.js';
import { announcementsRouter } from './announcements.routes.js';
import { moderationRouter } from './moderation.routes.js';
import { subjectsRouter } from './subjects.routes.js';
import { calendarRouter } from './calendar.routes.js';
import { ragRouter } from './rag.routes.js';
import { libraryRouter } from './library.routes.js';

export const rootApiRouter = Router();

rootApiRouter.use('/health', healthRouter);
rootApiRouter.use('/auth', authRouter);
rootApiRouter.use('/admin', adminRouter);
rootApiRouter.use('/academics', academicsRouter);
rootApiRouter.use('/assignments', assignmentsRouter);
rootApiRouter.use('/resources', resourcesRouter);
rootApiRouter.use('/papers', iaPapersRouter);
rootApiRouter.use('/ia-papers', iaPapersRouter);
rootApiRouter.use('/announcements', announcementsRouter);
rootApiRouter.use('/moderation', moderationRouter);
rootApiRouter.use('/subjects', subjectsRouter);
rootApiRouter.use('/calendar', calendarRouter);
rootApiRouter.use('/ai', ragRouter);
rootApiRouter.use('/library', libraryRouter);
