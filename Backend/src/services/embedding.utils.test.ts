import { describe, expect, test } from 'vitest';
import { normalizeEmbedding } from './embedding.utils.js';

describe('normalizeEmbedding', () => {
  test('returns an L2-normalized vector', () => {
    const normalized = normalizeEmbedding([3, 4]);

    expect(normalized[0]).toBeCloseTo(0.6);
    expect(normalized[1]).toBeCloseTo(0.8);
    expect(Math.hypot(...normalized)).toBeCloseTo(1);
  });

  test('rejects empty, zero-magnitude, and non-finite vectors', () => {
    expect(() => normalizeEmbedding([])).toThrow(/finite values/i);
    expect(() => normalizeEmbedding([0, 0])).toThrow(/non-zero magnitude/i);
    expect(() => normalizeEmbedding([1, Number.NaN])).toThrow(/finite values/i);
  });
});
