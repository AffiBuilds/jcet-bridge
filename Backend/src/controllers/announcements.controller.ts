/**
 * Campus Announcements & Real-Time Alerts Controller
 */

import { Request, Response } from 'express';
import { prisma } from '../config/db.js';
import { getIO } from '../config/socket.js';
import { AuthenticatedRequest } from '../middleware/auth.middleware.js';

/**
 * List Campus Announcements
 * GET /api/announcements
 */
export const getAnnouncements = async (_req: Request, res: Response): Promise<void> => {
  try {
    const announcements = await prisma.announcement.findMany({
      include: {
        author: {
          select: { name: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const formatted = announcements.map((a) => ({
      id: a.id,
      title: a.title,
      category: a.category,
      author: a.author?.name || 'JCET Administration',
      content: a.content,
      date: a.createdAt.toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      }),
      isUrgent: a.isUrgent,
      isPinned: a.isPinned,
      expiresAt: a.expiresAt,
      attachmentName: a.attachmentName,
      attachmentUrl: a.attachmentUrl,
    }));

    res.status(200).json({ announcements: formatted });
  } catch (error: any) {
    console.error('Announcements fetch error:', error);
    res.status(500).json({ error: 'Server Error', message: error.message });
  }
};

/**
 * Publish a New Campus Announcement
 * POST /api/announcements
 * authorId is set strictly from the authenticated JWT.
 */
export const createAnnouncement = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const authorId = req.user?.userId;
    if (!authorId) {
      res.status(401).json({ error: 'Unauthorized', message: 'User context required.' });
      return;
    }

    const { title, category, content, isUrgent, broadcastWhatsApp, isPinned, expiresAt, attachmentName, attachmentUrl } = req.body;

    if (!title || !category || !content) {
      res.status(400).json({ error: 'Validation Error', message: 'Title, category, and content are required.' });
      return;
    }

    const newAnnouncement = await prisma.announcement.create({
      data: {
        title,
        category,
        authorId,
        content,
        isUrgent: Boolean(isUrgent),
        broadcastWhatsApp: Boolean(broadcastWhatsApp),
        isPinned: Boolean(isPinned),
        expiresAt: expiresAt ? new Date(expiresAt) : null,
        attachmentName,
        attachmentUrl,
      },
      include: {
        author: {
          select: { name: true },
        },
      },
    });

    try {
      const io = getIO();
      io.emit('new_announcement', {
        id: newAnnouncement.id,
        title: newAnnouncement.title,
        category: newAnnouncement.category,
        author: newAnnouncement.author?.name || 'JCET Administration',
        content: newAnnouncement.content,
        date: 'Just now',
        isUrgent: newAnnouncement.isUrgent,
      });
    } catch (socketErr) {
      console.warn('Socket broadcast skipped (not initialized):', socketErr);
    }

    res.status(201).json({
      message: 'Announcement published and broadcasted successfully.',
      announcement: newAnnouncement,
    });
  } catch (error: any) {
    console.error('Create announcement error:', error);
    res.status(500).json({ error: 'Server Error', message: error.message });
  }
};
