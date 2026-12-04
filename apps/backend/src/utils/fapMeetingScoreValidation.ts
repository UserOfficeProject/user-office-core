/**
 * The score-scale fields of a call's `fap_review_basis` config.
 * `FapReviewBasisConfig` (resolvers/types/FieldConfig) satisfies this
 * structurally, which keeps the validator (and its spec) dependency-free.
 */
export interface MeetingScoreScale {
  minGrade: number;
  maxGrade: number;
  decimalPoints: number;
  nonNumericOptions: string[];
}

/**
 * Validates a meeting score against the call's configured score scale,
 * mirroring the constraints the UI enforces in `FinalRankingForm`:
 * - numeric scores must be within [minGrade, maxGrade] and use no more
 *   than `decimalPoints` decimals (0 = integers only)
 * - non-numeric scores must be one of the configured classification
 *   options (`nonNumericOptions`)
 *
 * Returns a human-readable error reason, or `null` when the score is valid.
 */
export const validateMeetingScore = (
  meetingScore: string,
  config: MeetingScoreScale
): string | null => {
  const score = meetingScore.trim();

  const decimalsWord = (n: number) =>
    n === 1 ? 'decimal point' : 'decimal points';
  const allowedNumeric = `a number between ${config.minGrade} and ${config.maxGrade} with at most ${config.decimalPoints} ${decimalsWord(
    config.decimalPoints
  )}`;

  const numeric = Number(score);
  if (score !== '' && !Number.isNaN(numeric)) {
    if (numeric < config.minGrade || numeric > config.maxGrade) {
      return `must be ${allowedNumeric}`;
    }

    const decimals = score.split('.')[1]?.length ?? 0;
    if (decimals > config.decimalPoints) {
      return `must have at most ${config.decimalPoints} ${decimalsWord(
        config.decimalPoints
      )}`;
    }

    return null;
  }

  if (!config.nonNumericOptions.includes(score)) {
    return config.nonNumericOptions.length
      ? `must be ${allowedNumeric} or one of: ${config.nonNumericOptions.join(', ')}`
      : `must be ${allowedNumeric}`;
  }

  return null;
};
