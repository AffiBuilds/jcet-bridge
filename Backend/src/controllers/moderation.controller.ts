import { Response } from 'express';
import { z } from 'zod';
import { ModerationStatus } from '@prisma/client';
import { prisma } from '../config/db.js';
import { AuthenticatedRequest } from '../middleware/auth.middleware.js';

const kindParamSchema = z.enum(['resource', 'paper', 'resources', 'papers']);
const rejectBodySchema = z.object({
  reason: z.string().trim().min(3, 'Rejection reason must be at least 3 characters.'),
});

function normalizeKind(kind: z.infer<typeof kindParamSchema>): 'resource' | 'paper' {
  return kind === 'resource' || kind === 'resources' ? 'resource' : 'paper';
}

/**
 * List Pending Resources and Papers (LECTURER only)
 * GET /api/moderation/pending
 */
export const getPendingModeration = async (
  _req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const [resources, papers] = await Promise.all([
      prisma.resource.findMany({
        where: { status: ModerationStatus.PENDING },
        include: { uploadedBy: { select: { id: true, name: true, idNumber: true } } },
        orderBy: { uploadDate: 'asc' },
      }),
      prisma.paper.findMany({
        where: { status: ModerationStatus.PENDING },
        include: { uploadedBy: { select: { id: true, name: true, idNumber: true } } },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    res.status(200).json({ resources, papers });
  } catch (error: any) {
    console.error('Pending moderation fetch error:', error);
    res.status(500).json({ error: 'Server Error', message: error.message });
  }
};

/**
 * Approve a Pending Resource or Paper (LECTURER only)
 * POST /api/moderation/:kind/:id/approve
 */
export const approveModerationItem = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const reviewerId = req.user?.userId;
    if (!reviewerId) {
      res.status(401).json({ error: 'Unauthorized', message: 'User context missing.' });
      return;
    }

    const parsedKind = kindParamSchema.safeParse(req.params.kind);
    if (!parsedKind.success) {
      res.status(400).json({
        error: 'Validation Error',
        message: 'Moderation kind must be "resource" or "paper".',
      });
      return;
    }

    const kind = normalizeKind(parsedKind.data);
    const { id } = req.params;

    if (kind === 'resource') {
      const existing = await prisma.resource.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Not Found', message: 'Resource not found.' });
        return;
      }
      const item = await prisma.$transaction(async (transaction) => {
        if (existing.status !== ModerationStatus.APPROVED) {
          await transaction.documentChunk.deleteMany({ where: { resourceId: id } });
        }
        return transaction.resource.update({
          where: { id },
          data: {
            status: ModerationStatus.APPROVED,
            reviewedById: reviewerId,
            reviewedAt: new Date(),
            rejectionReason: null,
          },
        });
      });
      res.status(200).json({
        message: 'Resource approved and queued for document ingestion.',
        item,
      });
      return;
    }

    const existing = await prisma.paper.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Not Found', message: 'Paper not found.' });
      return;
    }
    const item = await prisma.$transaction(async (transaction) => {
      if (existing.status !== ModerationStatus.APPROVED) {
        await transaction.documentChunk.deleteMany({ where: { paperId: id } });
      }
      return transaction.paper.update({
        where: { id },
        data: {
          status: ModerationStatus.APPROVED,
          reviewedById: reviewerId,
          reviewedAt: new Date(),
          rejectionReason: null,
        },
      });
    });
    res.status(200).json({
      message: 'Paper approved and queued for document ingestion.',
      item,
    });
  } catch (error: any) {
    console.error('Approve moderation item error:', error);
    res.status(500).json({ error: 'Server Error', message: error.message });
  }
};

/**
 * Reject a Pending Resource or Paper (LECTURER only; requires reason)
 * POST /api/moderation/:kind/:id/reject
 */
export const rejectModerationItem = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const reviewerId = req.user?.userId;
    if (!reviewerId) {
      res.status(401).json({ error: 'Unauthorized', message: 'User context missing.' });
      return;
    }

    const parsedKind = kindParamSchema.safeParse(req.params.kind);
    if (!parsedKind.success) {
      res.status(400).json({
        error: 'Validation Error',
        message: 'Moderation kind must be "resource" or "paper".',
      });
      return;
    }

    const parsedBody = rejectBodySchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({
        error: 'Validation Error',
        message: parsedBody.error.issues[0]?.message || 'Rejection reason is required.',
      });
      return;
    }

    const kind = normalizeKind(parsedKind.data);
    const { id } = req.params;
    const { reason } = parsedBody.data;

    if (kind === 'resource') {
      const existing = await prisma.resource.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Not Found', message: 'Resource not found.' });
        return;
      }
      const item = await prisma.resource.update({
        where: { id },
        data: {
          status: ModerationStatus.REJECTED,
          reviewedById: reviewerId,
          reviewedAt: new Date(),
          rejectionReason: reason,
        },
      });
      res.status(200).json({ message: 'Resource rejected.', item });
      return;
    }

    const existing = await prisma.paper.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Not Found', message: 'Paper not found.' });
      return;
    }
    const item = await prisma.paper.update({
      where: { id },
      data: {
        status: ModerationStatus.REJECTED,
        reviewedById: reviewerId,
        reviewedAt: new Date(),
        rejectionReason: reason,
      },
    });
    res.status(200).json({ message: 'Paper rejected.', item });
  } catch (error: any) {
    console.error('Reject moderation item error:', error);
    res.status(500).json({ error: 'Server Error', message: error.message });
  }
};
