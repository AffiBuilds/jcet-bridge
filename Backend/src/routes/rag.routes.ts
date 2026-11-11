/**
 * Local AI & RAG Route Handlers
 */

import { Router, Request, Response } from 'express';
import { queryLocalRag } from '../services/rag.service.js';
import { requireAuth } from '../middleware/auth.middleware.js';

export const ragRouter = Router();

/**
 * Ask Academic Doubt via Local RAG / Ollama
 * POST /api/ai/chat
 */
ragRouter.post('/chat', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const { question, subjectCode } = req.body;

    if (!question || typeof question !== 'string' || !question.trim()) {
      res.status(400).json({ error: 'Validation Error', message: 'Question prompt is required.' });
      return;
    }

    const result = await queryLocalRag(question.trim(), subjectCode);

    res.status(200).json({
      answer: result.answer,
      sources: result.sources,
      suggestedFollowUps: result.suggestedFollowUps,
      executionTimeMs: result.executionTimeMs,
      engine: 'Ollama Llama 3.2 + PostgreSQL Local RAG',
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('AI chat error:', error);
    res.status(500).json({ error: 'Server Error', message: error.message });
  }
});

