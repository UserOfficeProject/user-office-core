import 'reflect-metadata';
import { container } from 'tsyringe';

import { isProposalFeasibilityReviewPartiallyFeasibleGuard } from './isProposalFeasibilityReviewPartiallyFeasibleGuard';
import { Tokens } from '../../config/Tokens';
import { TechnicalReviewStatus } from '../../models/TechnicalReview';

describe('isProposalFeasibilityReviewPartiallyFeasibleGuard', () => {
  const mockReviewDataSource = {
    getTechnicalReviews: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    container.resolve = jest.fn((token) => {
      if (token === Tokens.ReviewDataSource) return mockReviewDataSource;

      return null;
    }) as any;
  });

  it('returns false if no technical reviews found', async () => {
    mockReviewDataSource.getTechnicalReviews.mockResolvedValue([]);
    const result = await isProposalFeasibilityReviewPartiallyFeasibleGuard({
      id: 1,
    });
    expect(result).toBe(false);
  });

  it('returns false if no technical review is PARTIALLY_FEASIBLE', async () => {
    mockReviewDataSource.getTechnicalReviews.mockResolvedValue([
      { status: TechnicalReviewStatus.FEASIBLE },
      { status: TechnicalReviewStatus.UNFEASIBLE },
    ]);
    const result = await isProposalFeasibilityReviewPartiallyFeasibleGuard({
      id: 1,
    });
    expect(result).toBe(false);
  });

  it('returns true if at least one technical review is PARTIALLY_FEASIBLE', async () => {
    mockReviewDataSource.getTechnicalReviews.mockResolvedValue([
      { status: TechnicalReviewStatus.FEASIBLE },
      { status: TechnicalReviewStatus.PARTIALLY_FEASIBLE },
    ]);
    const result = await isProposalFeasibilityReviewPartiallyFeasibleGuard({
      id: 1,
    });
    expect(result).toBe(true);
  });
});
