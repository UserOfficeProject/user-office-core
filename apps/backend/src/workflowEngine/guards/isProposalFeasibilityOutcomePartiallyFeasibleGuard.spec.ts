import 'reflect-metadata';
import { container } from 'tsyringe';

import { isProposalFeasibilityOutcomePartiallyFeasibleGuard } from './isProposalFeasibilityOutcomePartiallyFeasibleGuard';
import { Tokens } from '../../config/Tokens';
import { TechnicalReviewStatus } from '../../models/TechnicalReview';

const { FEASIBLE, PARTIALLY_FEASIBLE, UNFEASIBLE } = TechnicalReviewStatus;

describe('isProposalFeasibilityOutcomePartiallyFeasibleGuard', () => {
  const mockReviewDataSource = {
    getTechnicalReviews: jest.fn(),
  };

  const submitted = (...statuses: TechnicalReviewStatus[]) =>
    statuses.map((status) => ({ status, submitted: true }));

  const guardResultFor = async (reviews: unknown) => {
    mockReviewDataSource.getTechnicalReviews.mockResolvedValue(reviews);

    return isProposalFeasibilityOutcomePartiallyFeasibleGuard({
      id: 1,
    });
  };

  beforeEach(() => {
    jest.clearAllMocks();
    container.resolve = jest.fn((token) => {
      if (token === Tokens.ReviewDataSource) return mockReviewDataSource;

      return null;
    }) as typeof container.resolve;
  });

  it('returns false if no technical reviews found', async () => {
    expect(await guardResultFor([])).toBe(false);
    expect(await guardResultFor(null)).toBe(false);
  });

  it('returns false if any technical review is not submitted', async () => {
    expect(
      await guardResultFor([
        { status: PARTIALLY_FEASIBLE, submitted: true },
        { status: PARTIALLY_FEASIBLE, submitted: false },
      ])
    ).toBe(false);
  });

  it('returns true if the single technical review is partially feasible', async () => {
    expect(await guardResultFor(submitted(PARTIALLY_FEASIBLE))).toBe(true);
  });

  it('returns true for feasible and unfeasible technical reviews', async () => {
    expect(await guardResultFor(submitted(FEASIBLE, UNFEASIBLE))).toBe(true);
  });

  it('returns true for feasible and partially feasible technical reviews', async () => {
    expect(await guardResultFor(submitted(FEASIBLE, PARTIALLY_FEASIBLE))).toBe(
      true
    );
  });

  it('returns true for unfeasible and partially feasible technical reviews', async () => {
    expect(
      await guardResultFor(submitted(UNFEASIBLE, PARTIALLY_FEASIBLE))
    ).toBe(true);
  });

  it('returns false if all technical reviews are feasible', async () => {
    expect(await guardResultFor(submitted(FEASIBLE, FEASIBLE))).toBe(false);
  });

  it('returns false if all technical reviews are unfeasible', async () => {
    expect(await guardResultFor(submitted(UNFEASIBLE, UNFEASIBLE))).toBe(false);
  });
});
