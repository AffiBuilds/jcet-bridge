import { ENV } from '../config/env.js';
import { gemini, withGeminiRetry } from './gemini.client.js';
import { normalizeEmbedding } from './embedding.utils.js';

const EMBEDDING_DIMENSIONS = 768;
const EMBEDDING_BATCH_SIZE = 16;

export { normalizeEmbedding } from './embedding.utils.js';

export async function embedTexts(
  texts: string[],
  taskType: 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY'
): Promise<number[][]> {
  const result: number[][] = [];

  for (let start = 0; start < texts.length; start += EMBEDDING_BATCH_SIZE) {
    const batch = texts.slice(start, start + EMBEDDING_BATCH_SIZE);
    const response = await withGeminiRetry(() =>
      gemini.models.embedContent({
        model: ENV.GEMINI_EMBEDDING_MODEL,
        contents: batch,
        config: {
          taskType,
          outputDimensionality: EMBEDDING_DIMENSIONS,
        },
      })
    );

    if (!response.embeddings || response.embeddings.length !== batch.length) {
      throw new Error('Gemini returned an incomplete embedding batch.');
    }

    for (const embedding of response.embeddings) {
      const values = embedding.values;
      if (!values || values.length !== EMBEDDING_DIMENSIONS) {
        throw new Error('Gemini returned an embedding with an unexpected dimension.');
      }
      result.push(normalizeEmbedding(values));
    }
  }

  return result;
}

export async function embedQuery(question: string): Promise<number[]> {
  const [embedding] = await embedTexts([question], 'RETRIEVAL_QUERY');
  if (!embedding) throw new Error('Gemini returned no query embedding.');
  return embedding;
}
