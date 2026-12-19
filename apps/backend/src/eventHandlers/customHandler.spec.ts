import 'reflect-metadata';

import createCustomHandler from './customHandler';
import { ProposalDataSourceMock } from '../datasources/mockups/ProposalDataSource';
import { ReviewDataSourceMock } from '../datasources/mockups/ReviewDataSource';
import * as eventBusModule from '../events';
import { ApplicationEvent } from '../events/applicationEvents';
import { Event } from '../events/event.enum';
import { Proposal } from '../models/Proposal';
import {
  TechnicalReview,
  TechnicalReviewStatus,
} from '../models/TechnicalReview';

const { FEASIBLE, PARTIALLY_FEASIBLE, UNFEASIBLE } = TechnicalReviewStatus;

const technicalReview = (status: TechnicalReviewStatus, submitted = true) =>
  ({ proposalPk: 1, status, submitted }) as TechnicalReview;

const reviewSubmittedEvent = (status: TechnicalReviewStatus) =>
  ({
    type: Event.PROPOSAL_FEASIBILITY_REVIEW_SUBMITTED,
    technicalreview: technicalReview(status),
    isRejection: false,
    key: 'technicalreview',
    loggedInUserId: 1,
  }) as unknown as ApplicationEvent;

describe('customHandler PROPOSAL_FEASIBILITY_REVIEW_SUBMITTED', () => {
  let publishLog: string[];

  const runWithReviews = async (
    submittedStatus: TechnicalReviewStatus,
    reviews: TechnicalReview[]
  ) => {
    jest
      .spyOn(ReviewDataSourceMock.prototype, 'getTechnicalReviews')
      .mockResolvedValue(reviews);

    await createCustomHandler()(reviewSubmittedEvent(submittedStatus));

    return publishLog;
  };

  beforeEach(() => {
    publishLog = [];

    jest
      .spyOn(ProposalDataSourceMock.prototype, 'get')
      .mockResolvedValue({ primaryKey: 1 } as Proposal);

    jest.spyOn(eventBusModule, 'resolveApplicationEventBus').mockReturnValue({
      publish: async (event: ApplicationEvent) => {
        publishLog.push(`start ${event.type}`);
        await new Promise((resolve) => setTimeout(resolve, 1));
        publishLog.push(`end ${event.type}`);
      },
    } as never);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('publishes review, outcome and all submitted events one after another', async () => {
    const log = await runWithReviews(UNFEASIBLE, [
      technicalReview(UNFEASIBLE),
      technicalReview(UNFEASIBLE),
    ]);

    expect(log).toEqual([
      `start ${Event.PROPOSAL_FEASIBILITY_REVIEW_UNFEASIBLE}`,
      `end ${Event.PROPOSAL_FEASIBILITY_REVIEW_UNFEASIBLE}`,
      `start ${Event.PROPOSAL_FEASIBILITY_OUTCOME_UNFEASIBLE}`,
      `end ${Event.PROPOSAL_FEASIBILITY_OUTCOME_UNFEASIBLE}`,
      `start ${Event.PROPOSAL_ALL_FEASIBILITY_REVIEWS_SUBMITTED}`,
      `end ${Event.PROPOSAL_ALL_FEASIBILITY_REVIEWS_SUBMITTED}`,
    ]);
  });

  it.each([
    [[FEASIBLE, FEASIBLE], Event.PROPOSAL_FEASIBILITY_OUTCOME_FEASIBLE],
    [
      [FEASIBLE, UNFEASIBLE],
      Event.PROPOSAL_FEASIBILITY_OUTCOME_PARTIALLY_FEASIBLE,
    ],
    [
      [FEASIBLE, PARTIALLY_FEASIBLE],
      Event.PROPOSAL_FEASIBILITY_OUTCOME_PARTIALLY_FEASIBLE,
    ],
  ])(
    'publishes the outcome event for reviews %j',
    async (statuses, expectedOutcome) => {
      const log = await runWithReviews(
        statuses[0],
        statuses.map((status) => technicalReview(status))
      );

      expect(log).toContain(`start ${expectedOutcome}`);
    }
  );

  it('publishes only the review event while other reviews are not submitted', async () => {
    const log = await runWithReviews(PARTIALLY_FEASIBLE, [
      technicalReview(PARTIALLY_FEASIBLE),
      technicalReview(FEASIBLE, false),
    ]);

    expect(log).toEqual([
      `start ${Event.PROPOSAL_FEASIBILITY_REVIEW_PARTIALLY_FEASIBLE}`,
      `end ${Event.PROPOSAL_FEASIBILITY_REVIEW_PARTIALLY_FEASIBLE}`,
    ]);
  });
});
