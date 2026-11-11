/**
 * Coursework Assignments Controller
 *
 * Manages assignment listings, submission deadlines, and student submissions.
 */

import { Response } from 'express';
import { prisma } from '../config/db.js';
import { AuthenticatedRequest } from '../middleware/auth.middleware.js';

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
        professor: item.professor,
        dueDate: item.dueDate.toISOString().split('T')[0],
        daysRemaining: daysRemaining >= 0 ? daysRemaining : 0,
        priority: item.priority,
        maxScore: item.maxScore,
        description: item.description,
        attachedFile: item.attachedFileUrl,
        status: userSubmission ? userSubmission.status : 'pending',
        score: userSubmission?.score,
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
 * Submit Coursework for an Assignment
 * POST /api/assignments/:id/submit
 */
export const submitAssignment = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { id } = req.params;
    const studentId = req.user?.userId;
    const { fileUrl, filePublicId } = req.body;

    if (!studentId) {
      res.status(401).json({ error: 'Unauthorized', message: 'User context required.' });
      return;
    }

    if (!fileUrl) {
      res.status(400).json({ error: 'Validation Error', message: 'Submission document URL is required.' });
      return;
    }

    const submission = await prisma.assignmentSubmission.upsert({
      where: {
        assignmentId_studentId: {
          assignmentId: id,
          studentId,
        },
      },
      update: {
        fileUrl,
        filePublicId,
        status: 'submitted',
        submittedAt: new Date(),
      },
      create: {
        assignmentId: id,
        studentId,
        fileUrl,
        filePublicId,
        status: 'submitted',
      },
    });

    res.status(200).json({
      message: 'Assignment coursework submitted successfully.',
      submission,
    });
  } catch (error: any) {
    console.error('Assignment submission error:', error);
    res.status(500).json({ error: 'Server Error', message: error.message });
  }
};

