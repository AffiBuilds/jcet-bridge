export function normalizeEmbedding(values: number[]): number[] {
  if (values.length === 0 || values.some((value) => !Number.isFinite(value))) {
    throw new Error('Embedding vector must contain finite values.');
  }

  const magnitude = Math.sqrt(values.reduce((sum, value) => sum + value * value, 0));
  if (!Number.isFinite(magnitude) || magnitude === 0) {
    throw new Error('Embedding vector must have a non-zero magnitude.');
  }

  return values.map((value) => value / magnitude);
}
