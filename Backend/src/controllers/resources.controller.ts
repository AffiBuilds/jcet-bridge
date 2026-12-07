/**
 * Academic Resources & Examination Papers Archive Controller
 * Scoped to CSE Branch, VTU 2022 Scheme.
 */

import { Response } from 'express';
import { z } from 'zod';
import { ModerationStatus, PaperCategory, ResourceType, Role } from '@prisma/client';
import { prisma } from '../config/db.js';
import { BRANCH, SCHEME } from '../config/constants.js';
import { AuthenticatedRequest } from '../middleware/auth.middleware.js';
import { FileCapableRequest } from '../middleware/upload.middleware.js';
import { buildStorageFolder, deleteFile, uploadBuffer } from '../services/storage.service.js';

const createResourceSchema = z.object({
  title: z.string().trim().min(2, 'Title must be at least 2 characters.'),
  subjectCode: z
    .string()
    .trim()
    .min(2, 'Subject code is required.')
    .transform((v) => v.toUpperCase()),
  type: z.nativeEnum(ResourceType),
  moduleNumber: z.coerce.number().int().min(1).max(5).optional(),
  academicYear: z.string().trim().min(4).max(20).optional(),
  previewSnippet: z.string().trim().max(500).optional(),
});

const createPaperSchema = z.object({
  subjectCode: z
    .string()
    .trim()
    .min(2, 'Subject code is required.')
    .transform((v) => v.toUpperCase()),
  category: z.nativeEnum(PaperCategory),
  academicYear: z.string().trim().min(4, 'Academic year is required.').max(20),
  maxMarks: z.coerce.number().int().min(1).max(200).default(30),
  duration: z.string().trim().min(1, 'Duration is required.').max(40),
  hasSolution: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .transform((v) => (typeof v === 'boolean' ? v : v === 'true'))
    .default(true),
});

/**
 * Fetch Academic Resources (APPROVED + caller's own PENDING uploads)
 * GET /api/resources
 */
export const getResources = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.userId;
    const { semester, type, search } = req.query;

    const visibilityFilter = userId
      ? {
          OR: [
            { status: ModerationStatus.APPROVED },
            { status: ModerationStatus.PENDING, uploadedById: userId },
          ],
        }
      : { status: ModerationStatus.APPROVED };

    const andFilters: any[] = [visibilityFilter];

    if (semester && !isNaN(Number(semester))) {
      andFilters.push({ semester: Number(semester) });
    }

    if (type && typeof type === 'string' && type !== 'All') {
      const normalizedType = type.toUpperCase().replace(/\s+/g, '_');
      if (Object.values(ResourceType).includes(normalizedType as ResourceType)) {
        andFilters.push({ type: normalizedType as ResourceType });
      }
    }

    if (search && typeof search === 'string' && search.trim()) {
      const term = search.trim();
      andFilters.push({
        OR: [
          { title: { contains: term, mode: 'insensitive' } },
          { subjectName: { contains: term, mode: 'insensitive' } },
          { subjectCode: { contains: term, mode: 'insensitive' } },
        ],
      });
    }

    const resources = await prisma.resource.findMany({
      where: { AND: andFilters },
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
 * Upload and Create a Resource (STUDENT -> PENDING, LECTURER -> APPROVED)
 * POST /api/resources
 */
export const createResource = async (
  req: AuthenticatedRequest & FileCapableRequest,
  res: Response
): Promise<void> => {
  let uploadedPublicId: string | null = null;

  try {
    const userId = req.user?.userId;
    const role = req.user?.role;
    if (!userId || !role) {
      res.status(401).json({ error: 'Unauthorized', message: 'User context missing.' });
      return;
    }

    if (!req.file || !req.validatedFile) {
      res.status(400).json({ error: 'Validation Error', message: 'A valid file is required.' });
      return;
    }

    const parsed = createResourceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Validation Error',
        message: parsed.error.issues[0]?.message || 'Invalid resource payload.',
        issues: parsed.error.issues,
      });
      return;
    }

    const data = parsed.data;
    const subject = await prisma.subject.findUnique({
      where: { code: data.subjectCode },
    });

    if (!subject) {
      res.status(400).json({
        error: 'Validation Error',
        message: `Subject code "${data.subjectCode}" does not exist in the VTU 2022 CSE catalog.`,
      });
      return;
    }

    const uploaded = await uploadBuffer(req.file.buffer, {
      folder: buildStorageFolder('resources', subject.code),
      baseName: 'resource',
    });
    uploadedPublicId = uploaded.publicId;

    const status =
      role === Role.LECTURER ? ModerationStatus.APPROVED : ModerationStatus.PENDING;

    const resource = await prisma.resource.create({
      data: {
        title: data.title,
        subjectCode: subject.code,
        subjectName: subject.name,
        semester: subject.semester,
        type: data.type,
        format: req.validatedFile.ext.toUpperCase(),
        fileSizeBytes: uploaded.bytes,
        mimeType: req.validatedFile.mimeType,
        fileUrl: uploaded.secureUrl,
        filePublicId: uploaded.publicId,
        moduleNumber: data.moduleNumber ?? null,
        academicYear: data.academicYear ?? null,
        previewSnippet: data.previewSnippet ?? null,
        status,
        uploadedById: userId,
      },
    });

    res.status(201).json({
      message:
        status === ModerationStatus.APPROVED
          ? 'Resource uploaded and published; queued for document ingestion.'
          : 'Resource submitted for lecturer moderation.',
      resource,
    });
  } catch (error: any) {
    if (uploadedPublicId) {
      await deleteFile(uploadedPublicId).catch((cleanupErr) =>
        console.error('Failed to clean up Cloudinary resource after DB error:', cleanupErr)
      );
    }
    console.error('Create resource error:', error);
    res.status(500).json({ error: 'Server Error', message: error.message });
  }
};

/**
 * Fetch Examination Papers (APPROVED + caller's own PENDING uploads)
 * GET /api/papers (and /api/ia-papers)
 */
export const getIaPapers = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.userId;
    const { iaType, category, semester, search } = req.query;

    const visibilityFilter = userId
      ? {
          OR: [
            { status: ModerationStatus.APPROVED },
            { status: ModerationStatus.PENDING, uploadedById: userId },
          ],
        }
      : { status: ModerationStatus.APPROVED };

    const andFilters: any[] = [visibilityFilter];

    const catQuery = category || iaType;
    if (catQuery && typeof catQuery === 'string' && catQuery !== 'All') {
      const normalizedCat = catQuery.toUpperCase().replace(/-/g, '_').replace(/\s+/g, '_');
      if (Object.values(PaperCategory).includes(normalizedCat as PaperCategory)) {
        andFilters.push({ category: normalizedCat as PaperCategory });
      }
    }

    if (semester && !isNaN(Number(semester))) {
      andFilters.push({ semester: Number(semester) });
    }

    if (search && typeof search === 'string' && search.trim()) {
      const term = search.trim();
      andFilters.push({
        OR: [
          { subjectName: { contains: term, mode: 'insensitive' } },
          { subjectCode: { contains: term, mode: 'insensitive' } },
          { academicYear: { contains: term, mode: 'insensitive' } },
        ],
      });
    }

    const papers = await prisma.paper.findMany({
      where: { AND: andFilters },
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

/**
 * Upload and Create a Paper (STUDENT -> PENDING, LECTURER -> APPROVED)
 * POST /api/papers
 */
export const createPaper = async (
  req: AuthenticatedRequest & FileCapableRequest,
  res: Response
): Promise<void> => {
  let uploadedPublicId: string | null = null;

  try {
    const userId = req.user?.userId;
    const role = req.user?.role;
    if (!userId || !role) {
      res.status(401).json({ error: 'Unauthorized', message: 'User context missing.' });
      return;
    }

    if (!req.file || !req.validatedFile) {
      res.status(400).json({ error: 'Validation Error', message: 'A valid file is required.' });
      return;
    }

    const parsed = createPaperSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Validation Error',
        message: parsed.error.issues[0]?.message || 'Invalid paper payload.',
        issues: parsed.error.issues,
      });
      return;
    }

    const data = parsed.data;
    const subject = await prisma.subject.findUnique({
      where: { code: data.subjectCode },
    });

    if (!subject) {
      res.status(400).json({
        error: 'Validation Error',
        message: `Subject code "${data.subjectCode}" does not exist in the VTU 2022 CSE catalog.`,
      });
      return;
    }

    const uploaded = await uploadBuffer(req.file.buffer, {
      folder: buildStorageFolder('papers', subject.code),
      baseName: 'paper',
    });
    uploadedPublicId = uploaded.publicId;

    const status =
      role === Role.LECTURER ? ModerationStatus.APPROVED : ModerationStatus.PENDING;

    const paper = await prisma.paper.create({
      data: {
        subjectCode: subject.code,
        subjectName: subject.name,
        semester: subject.semester,
        category: data.category,
        academicYear: data.academicYear,
        maxMarks: data.maxMarks,
        duration: data.duration,
        hasSolution: data.hasSolution,
        fileSizeBytes: uploaded.bytes,
        mimeType: req.validatedFile.mimeType,
        fileUrl: uploaded.secureUrl,
        filePublicId: uploaded.publicId,
        status,
        uploadedById: userId,
      },
    });

    res.status(201).json({
      message:
        status === ModerationStatus.APPROVED
          ? 'Paper uploaded and published; queued for document ingestion.'
          : 'Paper submitted for lecturer moderation.',
      paper,
    });
  } catch (error: any) {
    if (uploadedPublicId) {
      await deleteFile(uploadedPublicId).catch((cleanupErr) =>
        console.error('Failed to clean up Cloudinary paper after DB error:', cleanupErr)
      );
    }
    console.error('Create paper error:', error);
    res.status(500).json({ error: 'Server Error', message: error.message });
  }
};
