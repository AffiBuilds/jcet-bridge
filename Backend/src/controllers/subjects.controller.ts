import { Response } from 'express';
import { z } from 'zod';
import { prisma } from '../config/db.js';
import { AuthenticatedRequest } from '../middleware/auth.middleware.js';

export const subjectsQuerySchema = z.object({
  semester: z.coerce.number().int().min(1).max(8).optional(),
});

/**
 * List Subjects (CSE VTU 2022 catalog)
 * GET /api/subjects?semester=1..8
 */
export const getSubjects = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const parsed = subjectsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Validation Error',
        message: parsed.error.issues[0]?.message || 'Invalid semester filter. Expected 1 to 8.',
      });
      return;
    }

    const { semester } = parsed.data;

    const subjects = await prisma.subject.findMany({
      where: semester !== undefined ? { semester } : undefined,
      select: {
        code: true,
        name: true,
        semester: true,
        category: true,
        isLab: true,
      },
      orderBy: [{ semester: 'asc' }, { code: 'asc' }],
    });

    res.status(200).json({ subjects });
  } catch (error: any) {
    console.error('Subjects fetch error:', error);
    res.status(500).json({ error: 'Server Error', message: error.message });
  }
};
