import { describe, expect, test } from 'vitest';
import { calculateInternals, MarksConfig } from './marks.service.js';

const baseConfig: MarksConfig = {
  failAtOrBelowAverage: 23,
  iaMaxMarks: 25,
  hasIaCalculator: true,
};

describe('calculateInternals', () => {
  test('both IAs pass', () => {
    const result = calculateInternals(24, 25, baseConfig);
    expect(result.average).toBe(24.5);
    expect(result.isFail).toBe(false);
    expect(result.ia2NeededToPass).toBeNull();
  });

  test('both IAs fail', () => {
    const result = calculateInternals(10, 15, baseConfig);
    expect(result.average).toBe(12.5);
    expect(result.isFail).toBe(true);
    expect(result.ia2NeededToPass).toBeNull();
  });

  test('exactly at threshold fails', () => {
    const result = calculateInternals(23, 23, baseConfig);
    expect(result.average).toBe(23);
    expect(result.isFail).toBe(true);
    expect(result.ia2NeededToPass).toBeNull();
  });

  test('ia2 missing and reachable', () => {
    const result = calculateInternals(24, undefined, baseConfig);
    expect(result.average).toBe(12);
    expect(result.isFail).toBe(true);
    // Need (24 + ia2) / 2 > 23 => ia2 > 22 => smallest integer is 23 (<= 25)
    expect(result.ia2NeededToPass).toBe(23);
  });

  test('ia2 missing and impossible', () => {
    const result = calculateInternals(10, undefined, baseConfig);
    expect(result.average).toBe(5);
    expect(result.isFail).toBe(true);
    // Need (10 + ia2) / 2 > 23 => ia2 > 36, impossible since iaMaxMarks is 25
    expect(result.ia2NeededToPass).toBeNull();
  });

  test('lab subject rejected when hasIaCalculator is false', () => {
    expect(() =>
      calculateInternals(20, 22, { ...baseConfig, hasIaCalculator: false })
    ).toThrow(/not supported/i);
  });
});
