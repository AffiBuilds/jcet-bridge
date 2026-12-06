import { GoogleGenAI } from '@google/genai';
import { ENV } from '../config/env.js';

export const gemini = new GoogleGenAI({ apiKey: ENV.GEMINI_API_KEY });

const MIN_REQUEST_INTERVAL_MS = 4_000;
let nextRequestAt = 0;
let requestQueue: Promise<void> = Promise.resolve();

function getStatusCode(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const candidate = error as {
    status?: unknown;
    response?: { status?: unknown };
  };
  const status = candidate.status ?? candidate.response?.status;
  return typeof status === 'number' ? status : undefined;
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function waitForRateLimit(): Promise<void> {
  const turn = requestQueue.then(async () => {
    const wait = Math.max(0, nextRequestAt - Date.now());
    if (wait > 0) await delay(wait);
    nextRequestAt = Date.now() + MIN_REQUEST_INTERVAL_MS;
  });
  requestQueue = turn.catch(() => undefined);
  await turn;
}

export async function withGeminiRetry<T>(request: () => Promise<T>): Promise<T> {
  const maxAttempts = 5;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    await waitForRateLimit();
    try {
      return await request();
    } catch (error) {
      const status = getStatusCode(error);
      const retryable = status === 429 || (status !== undefined && status >= 500);
      if (!retryable || attempt === maxAttempts - 1) throw error;

      const backoffMs = Math.min(1_000 * 2 ** attempt, 30_000);
      await delay(backoffMs + Math.floor(Math.random() * 250));
    }
  }

  throw new Error('Gemini request did not complete.');
}
