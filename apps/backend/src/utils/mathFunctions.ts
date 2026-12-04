import { FapProposalWithReviewGradesAndRanking } from '../models/Fap';
import { Review, ReviewStatus } from '../models/Review';

export const average = (numbers: number[]) => {
  const sum = numbers.reduce(function (sum, value) {
    return sum + value;
  }, 0);

  const avg = sum / numbers.length;

  return avg;
};

export const standardDeviation = (numbers: number[]) => {
  if (numbers.length < 2) {
    return NaN;
  }
  const avg = average(numbers);

  const squareDiffs = numbers?.map(function (value) {
    const diff = value - avg;
    const sqrDiff = diff * diff;

    return sqrDiff;
  });

  const avgSquareDiff = average(squareDiffs);

  const stdDev = Math.sqrt(avgSquareDiff);

  return Number(stdDev.toFixed(2));
};

export const getGrades = (reviews: Review[] | null | undefined) =>
  reviews
    ?.filter((review) => review.status === ReviewStatus.SUBMITTED)
    .map((review) => parseFloat(review.grade)) ?? [];

// Mirror the frontend's mathFunctions (2-dp rounding, std dev computed from
// the rounded average) so the frozen ranking uses exactly the same
// statistics as the live preview table.
const roundedAverage = (numbers: number[]) =>
  numbers.length ? Number(average(numbers).toFixed(2)) : NaN;

const roundedStandardDeviation = (numbers: number[]) => {
  if (numbers.length < 2) {
    return NaN;
  }
  const avg = roundedAverage(numbers);

  const squareDiffs = numbers.map(function (value) {
    const diff = value - avg;

    return diff * diff;
  });

  const avgSquareDiff = Number(
    (
      squareDiffs.reduce((sum, value) => sum + value, 0) / squareDiffs.length
    ).toFixed(2)
  );

  return Number(Math.sqrt(avgSquareDiff).toFixed(2));
};

const fapMeetingsComparator = (
  a: FapProposalWithReviewGradesAndRanking,
  b: FapProposalWithReviewGradesAndRanking
) => {
  // json_agg() can produce null entries for reviewers that have not
  // submitted a review; Number(null) === 0, so they must be filtered out
  // before any arithmetic.
  const numericGrades = (grades: string[]) =>
    grades
      .filter((grade) => grade != null && grade !== '')
      .map((grade) => Number(grade)) // Convert string to number
      .filter((grade) => !Number.isNaN(grade)); // Filter out non-numeric grades

  const aNumericReviews = numericGrades(a.reviewGrades);
  const bNumericReviews = numericGrades(b.reviewGrades);

  // Missing/empty meeting scores fall back to the review grade average.
  const scoreA = a.meetingScore || roundedAverage(aNumericReviews);
  const scoreB = b.meetingScore || roundedAverage(bNumericReviews);

  const isAClassification =
    a.meetingScore != null &&
    a.meetingScore !== '' &&
    isNaN(Number(a.meetingScore));
  const isBClassification =
    b.meetingScore != null &&
    b.meetingScore !== '' &&
    isNaN(Number(b.meetingScore));

  // Proposals without a meeting score and without numeric review grades
  // cannot be ranked and sort last.
  const aUnranked = !isAClassification && isNaN(Number(scoreA));
  const bUnranked = !isBClassification && isNaN(Number(scoreB));
  if (aUnranked || bUnranked) {
    if (aUnranked && bUnranked) {
      return a.proposalPk - b.proposalPk;
    }

    return aUnranked ? 1 : -1;
  }

  // Classification scores sort below numeric scores; among themselves
  // alphabetically.
  if (isAClassification && isBClassification) {
    return String(a.meetingScore).localeCompare(String(b.meetingScore));
  }
  if (isAClassification) {
    return 1;
  }
  if (isBClassification) {
    return -1;
  }

  const numericScoreA = Number(scoreA);
  const numericScoreB = Number(scoreB);

  if (numericScoreA !== numericScoreB) {
    return numericScoreB - numericScoreA;
  }

  // Ties: the more consistent (lower) spread of review grades ranks first.
  // A spread that cannot be measured (fewer than 2 reviews) sorts after a
  // measured one so the result never depends on the input order.
  const stdA = roundedStandardDeviation(aNumericReviews);
  const stdB = roundedStandardDeviation(bNumericReviews);
  const aHasStd = !Number.isNaN(stdA);
  const bHasStd = !Number.isNaN(stdB);
  if (aHasStd && bHasStd && stdA !== stdB) {
    return stdA < stdB ? -1 : 1;
  }
  if (aHasStd !== bHasStd) {
    return aHasStd ? -1 : 1;
  }

  // Deterministic final tie-break (same key as the live preview table) so
  // the frozen order never depends on database row order.
  return a.proposalPk - b.proposalPk;
};

/**
 * Rounds half down (0.5 → 0, 1.5 → 1, 1.6 → 2). `Math.round` rounds halves
 * toward +Infinity, so for positive values `-Math.round(-x)` pushes halves
 * down. Used for pro-rating shared instrument availability across FAPs so
 * per-FAP shares never round up past the total.
 */
export const roundHalfDown = (x: number) => -Math.round(-x);

export const sortByGradeOrAverageScore = (
  data: FapProposalWithReviewGradesAndRanking[]
) => {
  // Copy before sorting so the caller's array is not mutated
  return [...data].sort(fapMeetingsComparator);
};
