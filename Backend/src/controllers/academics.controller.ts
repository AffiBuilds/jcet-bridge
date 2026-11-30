/**
 * Academics Controller (Attendance & Continuous Internal Evaluation Scores)
 *
 * Serves subject-wise attendance percentages, status warnings (SAFE/WARNING/CRITICAL),
 * and IA-1, IA-2, IA-3 test performance records.
 */

import { Response } from 'express';
import { AttendanceStatus } from '@prisma/client';
import { prisma } from '../config/db.js';
import { AuthenticatedRequest } from '../middleware/auth.middleware.js';

/**
 * Get Student Attendance Records
 * GET /api/academics/attendance
 */
export const getStudentAttendance = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const studentId = req.user?.userId;

    if (!studentId) {
      res.status(401).json({ error: 'Unauthorized', message: 'User context missing.' });
      return;
    }

    const attendanceRecords = await prisma.attendance.findMany({
      where: { userId: studentId },
      orderBy: { subjectCode: 'asc' },
    });

    // Calculate overall aggregate attendance
    const totalHeld = attendanceRecords.reduce((acc, curr) => acc + curr.total, 0);
    const totalAttended = attendanceRecords.reduce((acc, curr) => acc + curr.attended, 0);
    const overallPercentage = totalHeld > 0 ? parseFloat(((totalAttended / totalHeld) * 100).toFixed(1)) : 0;

    res.status(200).json({
      overall: {
        totalHeld,
        totalAttended,
        overallPercentage,
        status:
          overallPercentage >= 85
            ? AttendanceStatus.SAFE
            : overallPercentage >= 75
            ? AttendanceStatus.WARNING
            : AttendanceStatus.CRITICAL,
      },
      records: attendanceRecords,
    });
  } catch (error: any) {
    console.error('Attendance fetch error:', error);
    res.status(500).json({ error: 'Server Error', message: error.message });
  }
};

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
