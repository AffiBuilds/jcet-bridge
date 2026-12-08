/**
 * Academics Controller (Continuous Internal Evaluation Scores)
 *
 * Serves IA-1 and IA-2 test performance records.
 */

import { Response } from 'express';
import { prisma } from '../config/db.js';
import { AuthenticatedRequest } from '../middleware/auth.middleware.js';

/**
 * Get Student IA Scores & Evaluation Records
 * GET /api/academics/ia-scores
 */
export const getStudentIaScores = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const studentId = req.user?.userId;

    if (!studentId) {
      res.status(401).json({ error: 'Unauthorized', message: 'User context missing.' });
      return;
    }

    const iaScores = await prisma.iaScore.findMany({
      where: { userId: studentId },
      orderBy: { subjectCode: 'asc' },
    });

    res.status(200).json({ iaScores });
  } catch (error: any) {
    console.error('IA scores fetch error:', error);
    res.status(500).json({ error: 'Server Error', message: error.message });
  }
};
