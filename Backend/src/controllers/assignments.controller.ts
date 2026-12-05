/**
 * Coursework Assignments Controller
 */

import { Response } from 'express';
import { z } from 'zod';
import { Priority, SubmissionStatus } from '@prisma/client';
import { prisma } from '../config/db.js';
import { AuthenticatedRequest } from '../middleware/auth.middleware.js';
import { FileCapableRequest } from '../middleware/upload.middleware.js';
import { buildStorageFolder, deleteFile, uploadBuffer } from '../services/storage.service.js';

const createAssignmentSchema = z.object({
  title: z.string().trim().min(2, 'Title must be at least 2 characters.'),
  subjectCode: z
    .string()
    .trim()
    .min(2, 'Subject code is required.')
    .transform((v) => v.toUpperCase()),
  dueDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), {
    message: 'Invalid dueDate ISO date string.',
  }),
  priority: z.nativeEnum(Priority).default(Priority.MEDIUM),
  maxScore: z.coerce.number().int().min(1).max(200).default(25),
  description: z.string().trim().min(2, 'Description is required.'),
});

/**
 * List All Available Assignments
 * GET /api/assignments
 */
export const getAssignments = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const studentId = req.user?.userId;

    const assignments = await prisma.assignment.findMany({
      include: {
        createdBy: {
          select: { name: true },
        },
        submissions: studentId
          ? {
              where: { studentId },
              select: {
                id: true,
                status: true,
                score: true,
                submittedAt: true,
                fileUrl: true,
              },
            }
          : false,
      },
      orderBy: { dueDate: 'asc' },
    });

    const now = new Date();

    const formatted = assignments.map((item) => {
      const daysRemaining = Math.ceil(
        (new Date(item.dueDate).getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
      );

      const userSubmission = (item as any).submissions?.[0];

      return {
        id: item.id,
        title: item.title,
        subjectCode: item.subjectCode,
        subjectName: item.subjectName,
        professor: item.createdBy?.name || 'Lecturer',
        dueDate: item.dueDate.toISOString().split('T')[0],
        daysRemaining: daysRemaining >= 0 ? daysRemaining : 0,
        priority: item.priority,
        maxScore: item.maxScore,
        description: item.description,
        attachedFile: item.attachedFileUrl,
        status: userSubmission ? userSubmission.status : SubmissionStatus.PENDING,
        score: userSubmission?.score ?? null,
        submissionDate: userSubmission?.submittedAt,
        submittedFile: userSubmission?.fileUrl,
      };
    });

    res.status(200).json({ assignments: formatted });
  } catch (error: any) {
    console.error('Assignments fetch error:', error);
    res.status(500).json({ error: 'Server Error', message: error.message });
  }
};

/**
 * Create a New Assignment (LECTURER only, optional attachment)
 * POST /api/assignments
 */
export const createAssignment = async (
  req: AuthenticatedRequest & FileCapableRequest,
  res: Response
): Promise<void> => {
  let uploadedPublicId: string | null = null;

  try {
    const lecturerId = req.user?.userId;
    if (!lecturerId) {
      res.status(401).json({ error: 'Unauthorized', message: 'User context missing.' });
      return;
    }

    const parsed = createAssignmentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Validation Error',
        message: parsed.error.issues[0]?.message || 'Invalid assignment payload.',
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

    let attachedFileUrl: string | null = null;
    if (req.file) {
      const uploaded = await uploadBuffer(req.file.buffer, {
        folder: buildStorageFolder('assignments', subject.code),
        baseName: 'assignment',
      });
      attachedFileUrl = uploaded.secureUrl;
      uploadedPublicId = uploaded.publicId;
    }

    const assignment = await prisma.assignment.create({
      data: {
        title: data.title,
        subjectCode: subject.code,
        subjectName: subject.name,
        dueDate: new Date(data.dueDate),
        priority: data.priority,
        maxScore: data.maxScore,
        description: data.description,
        attachedFileUrl,
        attachedFilePublicId: uploadedPublicId,
        createdById: lecturerId,
      },
    });

    res.status(201).json({
      message: 'Assignment created successfully.',
      assignment,
    });
  } catch (error: any) {
    if (uploadedPublicId) {
      await deleteFile(uploadedPublicId).catch((cleanupErr) =>
        console.error('Failed to clean up Cloudinary assignment attachment:', cleanupErr)
      );
    }
    console.error('Create assignment error:', error);
    res.status(500).json({ error: 'Server Error', message: error.message });
  }
};

/**
 * Submit or Resubmit Coursework for an Assignment (STUDENT only)
 * POST /api/assignments/:id/submissions
 * Rejects submissions after assignment.dueDate; deletes old Cloudinary file on replacement.
 */
export const submitAssignment = async (
  req: AuthenticatedRequest & FileCapableRequest,
  res: Response
): Promise<void> => {
  let newPublicId: string | null = null;

  try {
    const { id } = req.params;
    const studentId = req.user?.userId;

    if (!studentId) {
      res.status(401).json({ error: 'Unauthorized', message: 'User context required.' });
      return;
    }

    if (!req.file || !req.validatedFile) {
      res.status(400).json({ error: 'Validation Error', message: 'A valid file is required.' });
      return;
    }

    const assignment = await prisma.assignment.findUnique({ where: { id } });
    if (!assignment) {
      res.status(404).json({ error: 'Not Found', message: 'Assignment not found.' });
      return;
    }

    if (new Date() > assignment.dueDate) {
      res.status(400).json({
        error: 'Deadline Passed',
        message: 'Assignment due date has passed. Submissions are closed.',
      });
      return;
    }

    const existing = await prisma.assignmentSubmission.findUnique({
      where: {
        assignmentId_studentId: {
          assignmentId: id,
          studentId,
        },
      },
      select: { id: true, filePublicId: true },
    });

    const uploaded = await uploadBuffer(req.file.buffer, {
      folder: buildStorageFolder('submissions', assignment.subjectCode),
      baseName: 'submission',
    });
    newPublicId = uploaded.publicId;

    const submission = await prisma.assignmentSubmission.upsert({
      where: {
        assignmentId_studentId: {
          assignmentId: id,
          studentId,
        },
      },
      update: {
        fileUrl: uploaded.secureUrl,
        filePublicId: uploaded.publicId,
        status: SubmissionStatus.SUBMITTED,
        submittedAt: new Date(),
      },
      create: {
        assignmentId: id,
        studentId,
        fileUrl: uploaded.secureUrl,
        filePublicId: uploaded.publicId,
        status: SubmissionStatus.SUBMITTED,
      },
    });

    if (existing?.filePublicId && existing.filePublicId !== uploaded.publicId) {
      await deleteFile(existing.filePublicId).catch((cleanupErr) =>
        console.warn('Failed to delete previous submission file:', cleanupErr)
      );
    }

    res.status(200).json({
      message: existing
        ? 'Assignment submission replaced successfully.'
        : 'Assignment coursework submitted successfully.',
      submission,
    });
  } catch (error: any) {
    if (newPublicId) {
      await deleteFile(newPublicId).catch((cleanupErr) =>
        console.error('Failed to clean up Cloudinary submission after DB error:', cleanupErr)
      );
    }
    console.error('Assignment submission error:', error);
    res.status(500).json({ error: 'Server Error', message: error.message });
  }
};
