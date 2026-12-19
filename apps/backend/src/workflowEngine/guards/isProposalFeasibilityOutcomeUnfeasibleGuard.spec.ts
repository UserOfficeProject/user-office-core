import 'reflect-metadata';
import { container } from 'tsyringe';

import { isProposalFeasibilityOutcomeUnfeasibleGuard } from './isProposalFeasibilityOutcomeUnfeasibleGuard';
import { Tokens } from '../../config/Tokens';
import { TechnicalReviewStatus } from '../../models/TechnicalReview';

const { FEASIBLE, PARTIALLY_FEASIBLE, UNFEASIBLE } = TechnicalReviewStatus;

describe('isProposalFeasibilityOutcomeUnfeasibleGuard', () => {
  const mockReviewDataSource = {
    getTechnicalReviews: jest.fn(),
  };

  const submitted = (...statuses: TechnicalReviewStatus[]) =>
    statuses.map((status) => ({ status, submitted: true }));

  const guardResultFor = async (reviews: unknown) => {
    mockReviewDataSource.getTechnicalReviews.mockResolvedValue(reviews);

    return isProposalFeasibilityOutcomeUnfeasibleGuard({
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
        { status: UNFEASIBLE, submitted: true },
        { status: UNFEASIBLE, submitted: false },
      ])
    ).toBe(false);
  });

  it('returns true if all submitted technical reviews are unfeasible', async () => {
    expect(await guardResultFor(submitted(UNFEASIBLE, UNFEASIBLE))).toBe(true);
  });

  it('returns false if one technical review is partially feasible', async () => {
    expect(
      await guardResultFor(submitted(UNFEASIBLE, PARTIALLY_FEASIBLE))
    ).toBe(false);
  });

  it('returns false if one technical review is feasible', async () => {
    expect(await guardResultFor(submitted(UNFEASIBLE, FEASIBLE))).toBe(false);
  });
});
