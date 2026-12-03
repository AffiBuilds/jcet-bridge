/**
 * Academic Resources & Examination Papers Archive Controller
 * Scoped to CSE Branch, VTU 2022 Scheme.
 */

import { Request, Response } from 'express';
import { ResourceType, PaperCategory } from '@prisma/client';
import { prisma } from '../config/db.js';
import { BRANCH, SCHEME } from '../config/constants.js';

/**
 * Fetch Academic Resources (Lecture Notes, Question Banks, Lab Manuals)
 * GET /api/resources
 */
export const getResources = async (req: Request, res: Response): Promise<void> => {
  try {
    const { semester, type, search } = req.query;

    const whereClause: any = {};

    if (semester && !isNaN(Number(semester))) {
      whereClause.semester = Number(semester);
    }

    if (type && typeof type === 'string' && type !== 'All') {
      const normalizedType = type.toUpperCase().replace(/\s+/g, '_');
      if (Object.values(ResourceType).includes(normalizedType as ResourceType)) {
        whereClause.type = normalizedType as ResourceType;
      }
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
      orderBy: { uploadDate: 'desc' },
    });

    const formatted = resources.map((r) => ({
      id: r.id,
      title: r.title,
      subjectCode: r.subjectCode,
      subjectName: r.subjectName,
      semester: r.semester,
      branch: BRANCH,
      scheme: SCHEME,
      type: r.type,
      format: r.format,
      fileSizeBytes: r.fileSizeBytes,
      fileSize: `${(r.fileSizeBytes / (1024 * 1024)).toFixed(1)} MB`,
      mimeType: r.mimeType,
      moduleNumber: r.moduleNumber,
      academicYear: r.academicYear,
      status: r.status,
      uploadedBy: r.uploadedBy?.name || 'Lecturer',
      uploadDate: r.uploadDate.toISOString().split('T')[0],
      downloadsCount: r.downloadsCount,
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
 * Fetch Internal Assessment & Semester-End Examination Papers Archive
 * GET /api/ia-papers
 */
export const getIaPapers = async (req: Request, res: Response): Promise<void> => {
  try {
    const { iaType, category, semester, search } = req.query;

    const whereClause: any = {};

    const catQuery = category || iaType;
    if (catQuery && typeof catQuery === 'string' && catQuery !== 'All') {
      const normalizedCat = catQuery.toUpperCase().replace(/[\s-]+/g, '_');
      if (Object.values(PaperCategory).includes(normalizedCat as PaperCategory)) {
        whereClause.category = normalizedCat as PaperCategory;
      }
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

    const papers = await prisma.paper.findMany({
      where: whereClause,
      include: {
        uploadedBy: {
          select: { name: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const formatted = papers.map((p) => ({
      id: p.id,
      subjectCode: p.subjectCode,
      subjectName: p.subjectName,
      semester: p.semester,
      branch: BRANCH,
      scheme: SCHEME,
      category: p.category,
      academicYear: p.academicYear,
      maxMarks: p.maxMarks,
      duration: p.duration,
      fileSizeBytes: p.fileSizeBytes,
      fileSize: `${(p.fileSizeBytes / (1024 * 1024)).toFixed(1)} MB`,
      mimeType: p.mimeType,
      hasSolution: p.hasSolution,
      fileUrl: p.fileUrl,
      status: p.status,
      uploadedBy: p.uploadedBy?.name || 'Academic Administration',
      createdAt: p.createdAt,
    }));

    res.status(200).json({ papers: formatted });
  } catch (error: any) {
    console.error('Papers fetch error:', error);
    res.status(500).json({ error: 'Server Error', message: error.message });
  }
};
