import { Router, Response } from 'express';
import { RequestHandler } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth.middleware.js';
import { ENV } from '../config/env.js';
import {
  answerWithRag,
  GeminiUnavailableError,
  type RagFilters,
} from '../services/rag.service.js';

export const ragRouter = Router();

const chatRequestSchema = z.object({
  question: z.string().max(1000).trim().min(1),
  subjectCode: z.string().trim().min(2).max(32).transform((value) => value.toUpperCase()).optional(),
  semester: z.number().int().min(1).max(8).optional(),
});

const perUserRateLimit = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: AuthenticatedRequest) => req.user?.userId ?? 'unauthenticated',
  message: {
    error: 'Too Many Requests',
    message: 'Chat rate limit exceeded. Please wait a minute before trying again.',
  },
});

const perUserDailyLimit = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  max: ENV.GEMINI_DAILY_REQUEST_LIMIT,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: AuthenticatedRequest) => req.user?.userId ?? 'unauthenticated',
  message: {
    error: 'Daily Limit Reached',
    message: 'Your daily AI chat limit has been reached. Please try again tomorrow.',
  },
});

const chatHandler: RequestHandler = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  const parsed = chatRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Validation Error',
      message: parsed.error.issues[0]?.message ?? 'Invalid chat request.',
    });
    return;
  }

  const filters: RagFilters = {
    subjectCode: parsed.data.subjectCode,
    semester: parsed.data.semester,
  };

  try {
    const result = await answerWithRag(parsed.data.question, filters);
    res.status(200).json(result);
  } catch (error) {
    if (error instanceof GeminiUnavailableError) {
      res.status(503).json({
        error: 'Service Unavailable',
        message: 'The Gemini AI service is temporarily unavailable. Please try again later.',
      });
      return;
    }

    console.error('AI document retrieval failed.');
    res.status(500).json({
      error: 'Server Error',
      message: 'The uploaded material could not be searched. Please try again later.',
    });
  }
};

ragRouter.post('/chat', requireAuth, perUserRateLimit, perUserDailyLimit, chatHandler);

