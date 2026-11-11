/**
 * Campus Announcements & Real-Time Alerts Controller
 *
 * Integrates with Socket.io to instantly push urgent exam and timetable
 * notices to all active online students and faculty without page reloads.
 */

import { Request, Response } from 'express';
import { prisma } from '../config/db.js';
import { getIO } from '../config/socket.js';

/**
 * List Campus Announcements
 * GET /api/announcements
 */
export const getAnnouncements = async (_req: Request, res: Response): Promise<void> => {
  try {
    const announcements = await prisma.announcement.findMany({
      orderBy: { createdAt: 'desc' },
    });

    const formatted = announcements.map((a) => ({
      id: a.id,
      title: a.title,
      category: a.category,
      author: a.author,
      content: a.content,
      date: a.createdAt.toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      }),
      isUrgent: a.isUrgent,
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
 * Broadcasts in real-time to all connected Socket.io clients
 */
export const createAnnouncement = async (req: Request, res: Response): Promise<void> => {
  try {
    const { title, category, author, content, isUrgent, broadcastWhatsApp, attachmentName, attachmentUrl } = req.body;

    if (!title || !category || !content) {
      res.status(400).json({ error: 'Validation Error', message: 'Title, category, and content are required.' });
      return;
    }

    const newAnnouncement = await prisma.announcement.create({
      data: {
        title,
        category,
        author: author || 'JCET Administration',
        content,
        isUrgent: Boolean(isUrgent),
        broadcastWhatsApp: Boolean(broadcastWhatsApp),
        attachmentName,
        attachmentUrl,
      },
    });

    // Real-Time Socket.io Broadcast to all connected clients
    try {
      const io = getIO();
      io.emit('new_announcement', {
        id: newAnnouncement.id,
        title: newAnnouncement.title,
        category: newAnnouncement.category,
        author: newAnnouncement.author,
        content: newAnnouncement.content,
        date: 'Just now',
        isUrgent: newAnnouncement.isUrgent,
      });
      console.log(`📢 [Socket.io] Broadcasted new announcement: "${newAnnouncement.title}"`);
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

