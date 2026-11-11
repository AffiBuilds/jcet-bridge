/**
 * Academic Resources & IA Question Papers Archive Controller
 *
 * Provides verified VTU curriculum lecture notes, syllabus blueprints,
 * and previous Internal Assessment test papers.
 */

import { Request, Response } from 'express';
import { prisma } from '../config/db.js';

/**
 * Fetch Academic Resources (Lecture Notes, Question Banks, Lab Manuals)
 * GET /api/resources
 */
export const getResources = async (req: Request, res: Response): Promise<void> => {
  try {
    const { department, semester, type, search } = req.query;

    const whereClause: any = {};

    if (department && typeof department === 'string') {
      whereClause.department = department;
    }

    if (semester && !isNaN(Number(semester))) {
      whereClause.semester = Number(semester);
    }

    if (type && typeof type === 'string' && type !== 'All') {
      whereClause.type = type;
    }

    if (search && typeof search === 'string') {
      whereClause.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { subjectName: { contains: search, mode: 'insensitive' } },
        { subjectCode: { contains: search, mode: 'insensitive' } },
      ];
    }

    const resources = await prisma.resource.findMany({
      where: whereClause,
      include: {
        uploadedBy: {
          select: { name: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const formatted = resources.map((r) => ({
      id: r.id,
      title: r.title,
      subjectCode: r.subjectCode,
      subjectName: r.subjectName,
      semester: r.semester,
      department: r.department,
      type: r.type,
      format: r.format,
      fileSize: r.fileSize,
      uploadedBy: r.uploadedBy?.name || 'Faculty Member',
      uploadDate: r.createdAt.toISOString().split('T')[0],
      downloadsCount: r.downloadsCount,
      rating: r.rating,
      downloadUrl: r.fileUrl,
      previewSnippet: r.previewSnippet,
    }));

    res.status(200).json({ resources: formatted });
  } catch (error: any) {
    console.error('Resources fetch error:', error);
    res.status(500).json({ error: 'Server Error', message: error.message });
  }
};

/**
 * Fetch Internal Assessment (IA) Question Papers Archive
 * GET /api/ia-papers
 */
export const getIaPapers = async (req: Request, res: Response): Promise<void> => {
  try {
    const { scheme, iaType, semester, search } = req.query;

    const whereClause: any = {};

    if (scheme && typeof scheme === 'string' && scheme !== 'All') {
      whereClause.scheme = scheme;
    }

    if (iaType && typeof iaType === 'string' && iaType !== 'All') {
      whereClause.iaType = iaType;
    }

    if (semester && !isNaN(Number(semester))) {
      whereClause.semester = Number(semester);
    }

    if (search && typeof search === 'string') {
      whereClause.OR = [
        { subjectName: { contains: search, mode: 'insensitive' } },
        { subjectCode: { contains: search, mode: 'insensitive' } },
      ];
    }

    const papers = await prisma.iaPaper.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
    });

    res.status(200).json({ papers });
  } catch (error: any) {
    console.error('IA papers fetch error:', error);
    res.status(500).json({ error: 'Server Error', message: error.message });
  }
};

