import { sortByGradeOrAverageScore } from './mathFunctions';
import { FapProposalWithReviewGradesAndRanking } from '../models/Fap';

// fapProposalId doubles as proposalPk in these tests
const p = (
  fapProposalId: number,
  meetingScore: string | null,
  reviewGrades: (string | null)[]
) =>
  new FapProposalWithReviewGradesAndRanking(
    fapProposalId,
    reviewGrades as string[],
    fapProposalId,
    meetingScore
  );

const order = (proposals: FapProposalWithReviewGradesAndRanking[]) =>
  sortByGradeOrAverageScore(proposals).map(
    (proposal) => proposal.fapProposalId
  );

describe('sortByGradeOrAverageScore', () => {
  test('numeric meeting scores sort descending', () => {
    expect(order([p(1, '5', []), p(2, '3', []), p(3, '9', [])])).toStrictEqual([
      3, 1, 2,
    ]);
  });

  test('null and empty-string review grades are ignored, not counted as 0', () => {
    // Old behaviour counted Number(null) === 0, dragging the average down
    const unscored = [p(1, null, ['8', '9', null, null]), p(2, '8', [])];
    expect(order(unscored)).toStrictEqual([1, 2]);
  });

  test('proposals without a score and without usable grades sort last', () => {
    const proposals = [p(1, null, [null, null]), p(2, '1', [])];
    expect(order(proposals)).toStrictEqual([2, 1]);
  });

  test('ties fall back to the more consistent review spread', () => {
    // Both score 4; spread of [8,9] (0.71) is lower than [7,10] (1.5)
    const proposals = [p(1, '4', ['8', '9']), p(2, '4', ['7', '10'])];
    expect(order(proposals)).toStrictEqual([1, 2]);
    expect(
      order([p(1, '4', ['8', '9']), p(2, '4', ['7', '10'])])
    ).toStrictEqual([1, 2]);
  });

  test('an unmeasurable spread (fewer than 2 reviews) sorts after a measured one', () => {
    // Same score; p(1) has a single review (no std dev), p(2) has two
    const proposals = [p(1, '5', ['8']), p(2, '5', ['7', '9'])];
    expect(order(proposals)).toStrictEqual([2, 1]);
    expect(order([p(2, '5', ['7', '9']), p(1, '5', ['8'])])).toStrictEqual([
      2, 1,
    ]);
  });

  test('fully tied proposals resolve deterministically by fapProposalId', () => {
    const tied = [p(3, '5', ['7']), p(2, '5', ['7']), p(1, '5', ['7'])];
    expect(order([tied[0], tied[1], tied[2]])).toStrictEqual([1, 2, 3]);
    expect(order([tied[2], tied[0], tied[1]])).toStrictEqual([1, 2, 3]);
  });

  test('classification scores sort alphabetically among themselves', () => {
    const proposals = [p(1, 'excellent', []), p(2, 'good', [])];
    expect(order(proposals)).toStrictEqual([1, 2]);
  });

  test('classification scores sort below numeric scores', () => {
    const proposals = [p(1, '3', []), p(2, 'a', [])];
    expect(order(proposals)).toStrictEqual([1, 2]);
  });

  test('an empty-string meeting score falls back to the review average', () => {
    // Old behaviour treated '' as 0; it should behave like a missing score
    const proposals = [p(1, '', ['9']), p(2, '5', [])];
    expect(order(proposals)).toStrictEqual([1, 2]);
  });

  test('averages that only differ beyond 2 decimal places are ties', () => {
    // 8.00333... rounds to 8.00, matching the single 8.004 grade (8.00):
    // the spread (measured vs unmeasured) decides, exactly as in the preview
    const proposals = [p(1, null, ['8', '8', '8.01']), p(2, null, ['8.004'])];
    expect(order(proposals)).toStrictEqual([1, 2]);
  });

  test('the final tie-break uses proposalPk, not fapProposalId', () => {
    const highPkLowFpId = new FapProposalWithReviewGradesAndRanking(
      20, // proposalPk
      ['8'],
      1, // fapProposalId
      '5'
    );
    const lowPkHighFpId = new FapProposalWithReviewGradesAndRanking(
      10, // proposalPk
      ['8'],
      2, // fapProposalId
      '5'
    );
    const proposals = [highPkLowFpId, lowPkHighFpId];
    const orderByPk = (ps: FapProposalWithReviewGradesAndRanking[]) =>
      sortByGradeOrAverageScore(ps).map((p) => p.proposalPk);

    expect(orderByPk(proposals)).toStrictEqual([10, 20]);
    expect(orderByPk([proposals[1], proposals[0]])).toStrictEqual([10, 20]);
  });

  test('the result does not depend on the input order for mixed data', () => {
    const a = p(1, null, ['8', '9', null]);
    const b = p(2, '8', []);
    const c = p(3, null, ['7', '9']);
    const d = p(4, 'satisfactory', []);
    const e = p(5, null, [null]);
    expect(order([a, b, c, d, e])).toStrictEqual(order([e, d, c, b, a]));
  });
});
