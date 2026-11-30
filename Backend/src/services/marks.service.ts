/**
 * Pure internal assessment marks calculation service.
 * TODO: confirm fail threshold (currently 23) with the department.
 */

export interface MarksConfig {
  /** Average at or below which a student is marked as failing */
  failAtOrBelowAverage: number;
  /** Maximum marks for a single IA exam (defaults to 25) */
  iaMaxMarks?: number;
  /** Whether the subject supports the IA calculator (false for labs / non-credit) */
  hasIaCalculator?: boolean;
}

export interface InternalMarksResult {
  average: number;
  isFail: boolean;
  ia2NeededToPass: number | null;
}

/**
 * Calculates internal assessment result from IA1 and optional IA2.
 * Throws if the subject does not support the IA calculator (hasIaCalculator === false).
 */
export function calculateInternals(
  ia1: number,
  ia2: number | null | undefined,
  config: MarksConfig
): InternalMarksResult {
  if (config.hasIaCalculator === false) {
    throw new Error('IA calculator is not supported for this subject.');
  }

  const maxMarks = config.iaMaxMarks ?? 25;

  if (ia2 !== null && ia2 !== undefined) {
    const average = (ia1 + ia2) / 2;
    return {
      average,
      isFail: average <= config.failAtOrBelowAverage,
      ia2NeededToPass: null,
    };
  }

  const average = ia1 / 2;
  const isFail = average <= config.failAtOrBelowAverage;

  // Smallest integer IA2 such that (ia1 + ia2) / 2 > failAtOrBelowAverage
  const rawNeeded = Math.floor(2 * config.failAtOrBelowAverage - ia1) + 1;
  const ia2NeededToPass =
    rawNeeded > maxMarks ? null : Math.max(0, rawNeeded);

  return {
    average,
    isFail,
    ia2NeededToPass,
  };
}
