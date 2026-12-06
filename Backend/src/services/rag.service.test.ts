import { beforeEach, describe, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  queryRaw: vi.fn(),
  embedQuery: vi.fn(),
  generateContent: vi.fn(),
  withGeminiRetry: vi.fn((request: () => Promise<unknown>) => request()),
}));

vi.mock('../config/db.js', () => ({
  prisma: { $queryRaw: mocks.queryRaw },
}));

vi.mock('./embedding.service.js', () => ({
  embedQuery: mocks.embedQuery,
}));

vi.mock('./gemini.client.js', () => ({
  gemini: { models: { generateContent: mocks.generateContent } },
  withGeminiRetry: mocks.withGeminiRetry,
}));

import {
  answerWithRag,
  buildRetrievalQuery,
  NO_CONTEXT_ANSWER,
} from './rag.service.js';

describe('RAG chat', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('builds retrieval filters for approved subject and semester chunks', () => {
    const query = buildRetrievalQuery(Array(768).fill(0.1), {
      subjectCode: '21CS61',
      semester: 6,
    });

    expect(query.sql).toContain('dc."subjectCode"');
    expect(query.sql).toContain('dc."semester"');
    expect(query.sql).toContain(`resource."status" = 'APPROVED'`);
    expect(query.sql).toContain(`paper."status" = 'APPROVED'`);
    expect(query.sql).toContain('dc.embedding <=>');
    expect(query.sql).toContain('LIMIT 6');
    expect(JSON.stringify(query.values)).toContain('21CS61');
    expect(JSON.stringify(query.values)).toContain('6');
  });

  test('returns the fixed no-context answer without calling Gemini', async () => {
    mocks.embedQuery.mockResolvedValue(Array(768).fill(0.1));
    mocks.queryRaw.mockResolvedValue([]);

    await expect(answerWithRag('What is in this course?', { subjectCode: '21CS61' })).resolves.toEqual({
      answer: NO_CONTEXT_ANSWER,
      sources: [],
    });

    expect(mocks.generateContent).not.toHaveBeenCalled();
  });
});
