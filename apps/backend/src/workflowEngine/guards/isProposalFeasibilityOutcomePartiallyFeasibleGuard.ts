import { container } from 'tsyringe';

import { Tokens } from '../../config/Tokens';
import { ReviewDataSource } from '../../datasources/ReviewDataSource';
import { TechnicalReviewStatus } from '../../models/TechnicalReview';
import { getFeasibilityOutcome } from '../../utils/helperFunctions';
import { Entity, GuardFn } from '../stateMachine/stateMachine';

export const isProposalFeasibilityOutcomePartiallyFeasibleGuard: GuardFn =
  async (entity: Entity) => {
    const reviewDataSource = container.resolve<ReviewDataSource>(
      Tokens.ReviewDataSource
    );

    const technicalReviews = await reviewDataSource.getTechnicalReviews(
      entity.id
    );

    return (
      getFeasibilityOutcome(technicalReviews) ===
      TechnicalReviewStatus.PARTIALLY_FEASIBLE
    );
  };
