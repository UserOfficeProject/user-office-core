import { logger } from '@user-office-software/duo-logger';
import {
  createInstrumentValidationSchema,
  updateInstrumentValidationSchema,
  deleteInstrumentValidationSchema,
  assignScientistsToInstrumentValidationSchema,
  removeScientistFromInstrumentValidationSchema,
  setAvailabilityTimeOnInstrumentValidationSchema,
  submitInstrumentValidationSchema,
} from '@user-office-software/duo-validation';
import { inject, injectable } from 'tsyringe';

import { UserAuthorization } from '../auth/UserAuthorization';
import { Tokens } from '../config/Tokens';
import { CallDataSource } from '../datasources/CallDataSource';
import { FapDataSource } from '../datasources/FapDataSource';
import { InstrumentDataSource } from '../datasources/InstrumentDataSource';
import { QuestionaryDataSource } from '../datasources/QuestionaryDataSource';
import { ReviewDataSource } from '../datasources/ReviewDataSource';
import { StatusDataSource } from '../datasources/StatusDataSource';
import { TechniqueDataSource } from '../datasources/TechniqueDataSource';
import { Authorized, EventBus, ValidateArgs } from '../decorators';
import { Event } from '../events/event.enum';
import { Instrument, InstrumentsHasProposals } from '../models/Instrument';
import { rejection, Rejection } from '../models/Rejection';
import { Roles } from '../models/Role';
import { UserWithRole } from '../models/User';
import {
  AssignProposalsToInstrumentsArgs,
  RemoveProposalsFromInstrumentArgs,
} from '../resolvers/mutations/AssignProposalsToInstrumentsMutation';
import {
  RemoveScientistFromInstrumentArgs,
  AssignScientistsToInstrumentArgs,
} from '../resolvers/mutations/AssignScientistsToInstrument';
import { CreateInstrumentArgs } from '../resolvers/mutations/CreateInstrumentMutation';
import {
  UpdateInstrumentArgs,
  InstrumentAvailabilityTimeArgs,
  InstrumentSubmitInFapArgs,
} from '../resolvers/mutations/UpdateInstrumentMutation';
import { sortByRankOrAverageScore } from '../utils/mathFunctions';
import { ApolloServerErrorCodeExtended } from '../utils/utilTypes';
import { ProposalDataSource } from './../datasources/ProposalDataSource';
@injectable()
export default class InstrumentMutations {
  constructor(
    @inject(Tokens.InstrumentDataSource)
    private dataSource: InstrumentDataSource,
    @inject(Tokens.FapDataSource) private fapDataSource: FapDataSource,
    @inject(Tokens.ProposalDataSource)
    private proposalDataSource: ProposalDataSource,
    @inject(Tokens.StatusDataSource)
    private statusDataSource: StatusDataSource,
    @inject(Tokens.UserAuthorization) private userAuth: UserAuthorization,
    @inject(Tokens.ReviewDataSource)
    private reviewDataSource: ReviewDataSource,
    @inject(Tokens.CallDataSource)
    private callDataSource: CallDataSource,
    @inject(Tokens.QuestionaryDataSource)
    private questionaryDataSource: QuestionaryDataSource,
    @inject(Tokens.TechniqueDataSource)
    private techniqueDataSource: TechniqueDataSource
  ) {}

  @EventBus(Event.INSTRUMENT_CREATED)
  @ValidateArgs(createInstrumentValidationSchema)
  @Authorized([Roles.USER_OFFICER])
  async create(
    agent: UserWithRole | null,
    args: CreateInstrumentArgs
  ): Promise<Instrument | Rejection> {
    return this.dataSource.create(args).catch((error) => {
      return rejection(
        'Could not create instrument',
        { agent, shortCode: args.shortCode },
        error
      );
    });
  }

  @EventBus(Event.INSTRUMENT_UPDATED)
  @ValidateArgs(updateInstrumentValidationSchema)
  @Authorized([Roles.USER_OFFICER])
  async update(
    agent: UserWithRole | null,
    args: UpdateInstrumentArgs
  ): Promise<Instrument | Rejection> {
    try {
      const currentInstrument = await this.dataSource.getInstrument(args.id);

      if (!currentInstrument) {
        return rejection('Instrument not found', { instrumentId: args.id });
      }

      if (
        args.managerUserId &&
        args.managerUserId !== currentInstrument.managerUserId &&
        args.updateTechReview
      ) {
        const updateSuccess =
          await this.reviewDataSource.updateInstrumentContact(
            args.managerUserId,
            currentInstrument.id
          );

        if (!updateSuccess) {
          return rejection('Failed to update contact ', {
            instrumentId: currentInstrument.id,
            managerUserId: args.managerUserId,
          });
        }
      }

      return await this.dataSource.update(args);
    } catch (error) {
      logger.logError('Error updating instrument:', {
        message: (error as Error)?.message,
        stack: (error as Error)?.stack,
      });

      return rejection(
        'Could not update instrument',
        { agent, instrumentId: args.id },
        error
      );
    }
  }

  @EventBus(Event.INSTRUMENT_DELETED)
  @ValidateArgs(deleteInstrumentValidationSchema)
  @Authorized([Roles.USER_OFFICER])
  async delete(
    agent: UserWithRole | null,
    args: { id: number }
  ): Promise<Instrument | Rejection> {
    return this.dataSource.delete(args.id).catch((error) => {
      return rejection(
        'Could not delete instrument',
        { agent, instrumentId: args.id },
        error
      );
    });
  }

  async checkIfProposalsAreOnSameCallAsInstrument(
    inputArguments: AssignProposalsToInstrumentsArgs,
    instrumentId: number
  ) {
    const fullProposals = await this.proposalDataSource.getProposalsByPks(
      inputArguments.proposalPks
    );

    const proposalsUniqueCallIds = fullProposals
      .map((fullProposal) => fullProposal.callId)
      .filter((proposal, index, array) => array.indexOf(proposal) === index);

    const proposalCallsWithInstrument =
      await this.dataSource.getCallsByInstrumentId(
        instrumentId,
        proposalsUniqueCallIds
      );

    const proposalsOnSameCallAsInstrument = fullProposals.filter((proposal) =>
      proposalCallsWithInstrument.some(
        (call) => call.callId === proposal.callId
      )
    );

    return (
      proposalsOnSameCallAsInstrument.length ===
      inputArguments.proposalPks.length
    );
  }

  @Authorized([Roles.USER_OFFICER])
  async assignProposalsToInstruments(
    agent: UserWithRole | null,
    args: AssignProposalsToInstrumentsArgs
  ): Promise<InstrumentsHasProposals | Rejection> {
    return this.assignProposalsToInstrumentsInternal(agent, args);
  }

  @EventBus(Event.PROPOSAL_INSTRUMENTS_SELECTED)
  async assignProposalsToInstrumentsInternal(
    agent: UserWithRole | null,
    args: AssignProposalsToInstrumentsArgs
  ): Promise<InstrumentsHasProposals | Rejection> {
    let result: InstrumentsHasProposals | Rejection = rejection(
      'Could not assign proposal/s to instrument',
      {
        agent,
        args,
      }
    );

    const instrumentHasProposalIds: number[] = [];

    const proposalsWithRemovedInstruments = new Set<number>();

    // TODO: Cleanup this part because it is quite ugly
    for await (const instrumentId of args.instrumentIds) {
      const allProposalsAreOnSameCallAsInstrument =
        await this.checkIfProposalsAreOnSameCallAsInstrument(
          args,
          instrumentId
        );

      if (!allProposalsAreOnSameCallAsInstrument) {
        return rejection(
          'One or more proposals can not be assigned to instrument, because instrument is not in the call',
          { args }
        );
      }

      const instrument = await this.dataSource.getInstrument(instrumentId);

      if (!instrument) {
        return rejection(
          'Cannot assign the proposal to the instrument because the proposals call has no such instrument',
          { agent, args }
        );
      }

      for await (const proposalPk of args.proposalPks) {
        // all instruments currently on a proposal
        const proposalInstruments =
          await this.dataSource.getInstrumentsByProposalPk(proposalPk);

        // Instruments on the proposal to remove
        const proposalInstrumentsToRemove = proposalInstruments.filter(
          (i) => !args.instrumentIds.includes(i.id)
        );

        if (proposalInstrumentsToRemove.length) {
          await Promise.all(
            proposalInstrumentsToRemove.map((i) => {
              return this.dataSource.removeProposalsFromInstrument(
                [proposalPk],
                i.id
              );
            })
          );

          proposalsWithRemovedInstruments.add(proposalPk);
        }

        if (proposalInstruments.find((i) => i.id === instrumentId)) {
          continue;
        }

        const {
          instrumentHasProposalIds: [instrumentHasProposalId],
        } = await this.dataSource.assignProposalToInstrument(
          proposalPk,
          instrumentId
        );
        instrumentHasProposalIds.push(instrumentHasProposalId);

        const needTechReview =
          await this.proposalDataSource.doesProposalNeedTechReview(proposalPk);

        if (needTechReview) {
          const technicalReview =
            await this.reviewDataSource.getProposalInstrumentTechnicalReview(
              proposalPk,
              instrumentId
            );

          if (technicalReview) {
            await this.proposalDataSource.updateProposalTechnicalReviewer({
              userId: instrument.managerUserId,
              proposalPks: [proposalPk],
              instrumentId: instrument.id,
            });
          } else {
            const proposal = await this.proposalDataSource.get(proposalPk);

            if (!proposal) {
              return rejection(
                'Cannot find the proposal for the technical review to be created',
                { agent, args }
              );
            }

            const call = await this.callDataSource.getCall(proposal.callId);

            if (!call) {
              return rejection(
                'Cannot find the call for proposal of the technical review to be created',
                { agent, args }
              );
            }

            const technicalReviewQuestionary =
              await this.questionaryDataSource.create(
                proposal.proposerId,
                call.technicalReviewTemplateId
              );

            await this.reviewDataSource.setTechnicalReview(
              {
                proposalPk: proposalPk,
                comment: null,
                publicComment: null,
                reviewerId: instrument.managerUserId,
                timeAllocation: null,
                status: null,
                files: null,
                submitted: false,
                instrumentId: instrument.id,
                questionaryId: technicalReviewQuestionary.questionaryId,
              },
              false
            );
            await this.proposalDataSource.updateProposalTechnicalReviewer({
              userId: instrument.managerUserId,
              proposalPks: [proposalPk],
              instrumentId: instrument.id,
            });
          }
        }
      }
    }

    if (proposalsWithRemovedInstruments.size) {
      await this.fapDataSource.deleteOrphanedFapReviews([
        ...proposalsWithRemovedInstruments,
      ]);
    }

    result = new InstrumentsHasProposals(
      instrumentHasProposalIds,
      args.instrumentIds,
      args.proposalPks,
      false
    );

    return result;
  }

  @Authorized([Roles.USER_OFFICER])
  async removeProposalsFromInstrument(
    agent: UserWithRole | null,
    args: RemoveProposalsFromInstrumentArgs
  ): Promise<boolean | Rejection> {
    return this.dataSource
      .removeProposalsFromInstrument(args.proposalPks)
      .then(async (result) => {
        if (result) {
          // Removing the proposal-instrument link cascade-deletes the
          // matching FAP proposal rows, so delete the FAP reviews that no
          // longer have a matching proposal-FAP assignment.
          await this.fapDataSource.deleteOrphanedFapReviews(args.proposalPks);
        }

        return result;
      })
      .catch((error) => {
        return rejection(
          'Could not remove assigned proposal/s from instrument',
          { agent, args },
          error
        );
      });
  }

  @ValidateArgs(assignScientistsToInstrumentValidationSchema)
  @Authorized([Roles.USER_OFFICER])
  async assignScientistsToInstrument(
    agent: UserWithRole | null,
    args: AssignScientistsToInstrumentArgs
  ): Promise<boolean | Rejection> {
    return this.dataSource
      .assignScientistsToInstrument(args.scientistIds, args.instrumentId)
      .catch((error) => {
        return rejection(
          'Could not assign scientist/s to instrument',
          { agent, args },
          error
        );
      });
  }

  @ValidateArgs(removeScientistFromInstrumentValidationSchema)
  @Authorized([Roles.USER_OFFICER])
  async removeScientistFromInstrument(
    agent: UserWithRole | null,
    args: RemoveScientistFromInstrumentArgs
  ): Promise<boolean | Rejection> {
    return this.dataSource
      .removeScientistFromInstrument(args.scientistId, args.instrumentId)
      .catch((error) => {
        return rejection(
          'Could not remove assigned scientist/s from instrument',
          { agent, args },
          error
        );
      });
  }

  @ValidateArgs(setAvailabilityTimeOnInstrumentValidationSchema)
  @Authorized([Roles.USER_OFFICER, Roles.FAP_SECRETARY])
  async setAvailabilityTimeOnInstrument(
    agent: UserWithRole | null,
    args: InstrumentAvailabilityTimeArgs
  ): Promise<boolean | Rejection> {
    try {
      const callsWithInstrument = await this.dataSource.getCallsByInstrumentId(
        args.instrumentId,
        [args.callId]
      );
      const instrumentIsAssignedToCall = callsWithInstrument.some(
        ({ callId, instrumentId }) =>
          callId === args.callId && instrumentId === args.instrumentId
      );

      if (!instrumentIsAssignedToCall) {
        return rejection('Instrument is not assigned to call', {
          agent,
          args,
        });
      }

      if (!this.userAuth.isUserOfficer(agent)) {
        const [faps, fapsUsingInstrument] = await Promise.all([
          this.fapDataSource.getFapsByCallId(args.callId),
          this.fapDataSource.getFapProposalsByInstrument(
            args.instrumentId,
            args.callId,
            {}
          ),
        ]);
        const fapIdsUsingInstrument = new Set(
          fapsUsingInstrument.map(({ fapId }) => fapId)
        );
        // the secretary can only edit availability for instruments
        // belonging to their FAP, where the edit permission is enabled.
        const canEditAvailabilityTime = faps.some(
          (fap) =>
            fapIdsUsingInstrument.has(fap.id) &&
            fap.editInstrumentAvailabilityTime &&
            agent?.id !== undefined &&
            fap.fapSecretariesUserIds?.includes(agent.id)
        );

        if (!canEditAvailabilityTime) {
          return rejection(
            'Setting instrument availability time is not permitted',
            {
              code: ApolloServerErrorCodeExtended.INSUFFICIENT_PERMISSIONS,
              agent,
              args,
            }
          );
        }
      }

      return await this.dataSource.setAvailabilityTimeOnInstrument(
        args.callId,
        args.instrumentId,
        args.availabilityTime
      );
    } catch (error) {
      return rejection(
        'Could not set availability time on instrument',
        { agent, args },
        error
      );
    }
  }

  @EventBus(Event.PROPOSAL_FAP_MEETING_INSTRUMENT_SUBMITTED)
  @ValidateArgs(submitInstrumentValidationSchema)
  @Authorized([Roles.USER_OFFICER])
  async submitInstrumentInFap(
    agent: UserWithRole | null,
    args: InstrumentSubmitInFapArgs
  ): Promise<InstrumentsHasProposals | Rejection> {
    if (
      !this.userAuth.isApiToken(agent) &&
      !this.userAuth.isUserOfficer(agent)
    ) {
      return rejection('Submitting FAP instrument is not permitted', {
        code: ApolloServerErrorCodeExtended.INSUFFICIENT_PERMISSIONS,
        agent,
        args,
      });
    }

    const allInstrumentProposals =
      await this.fapDataSource.getFapProposalsByInstrument(
        args.instrumentId,
        args.callId,
        { fapId: args.fapId }
      );

    const submittedFapInstrumentProposalPks = allInstrumentProposals.map(
      (fapInstrumentProposal) => fapInstrumentProposal.proposalPk
    );

    const fapProposalsWithReviewsAndRanking =
      await this.fapDataSource.getFapProposalsWithReviewGradesAndRanking(
        submittedFapInstrumentProposalPks
      );

    const allFapMeetingsHasRankings = fapProposalsWithReviewsAndRanking.every(
      (fapProposalWithReviewsAndRanking) =>
        !!fapProposalWithReviewsAndRanking.rankOrder
    );

    if (!allFapMeetingsHasRankings) {
      const sortedFapProposals = sortByRankOrAverageScore(
        fapProposalsWithReviewsAndRanking
      );

      const allProposalsWithRankings = sortedFapProposals.map(
        (sortedFapProposal, index) => {
          if (!sortedFapProposal.rankOrder) {
            sortedFapProposal.rankOrder = index + 1;
          }

          return sortedFapProposal;
        }
      );

      await Promise.all(
        allProposalsWithRankings.map((proposalWithRanking) => {
          return this.fapDataSource.saveFapMeetingDecision({
            proposalPk: proposalWithRanking.proposalPk,
            rankOrder: proposalWithRanking.rankOrder,
            instrumentId: args.instrumentId,
            fapId: args.fapId,
          });
        })
      );
    }

    return this.dataSource
      .submitInstrumentInFap(
        submittedFapInstrumentProposalPks,
        args.instrumentId
      )
      .catch((error) => {
        return rejection(
          'Could not submit instrument in FAP',
          { agent, args },
          error
        );
      });
  }

  @EventBus(Event.PROPOSAL_FAP_MEETING_INSTRUMENT_UNSUBMITTED)
  @Authorized([Roles.USER_OFFICER])
  async unsubmitInstrumentInFap(
    agent: UserWithRole | null,
    args: InstrumentSubmitInFapArgs
  ): Promise<InstrumentsHasProposals | Rejection> {
    if (
      !this.userAuth.isApiToken(agent) &&
      !this.userAuth.isUserOfficer(agent) &&
      !(await this.userAuth.isChairOrSecretaryOfFap(agent, args.fapId))
    ) {
      return rejection('Unsubmitting instrument in FAP is not permitted', {
        code: ApolloServerErrorCodeExtended.INSUFFICIENT_PERMISSIONS,
        agent,
        args,
      });
    }

    const allInstrumentProposals =
      await this.fapDataSource.getFapProposalsByInstrument(
        args.instrumentId,
        args.callId,
        { fapId: args.fapId }
      );

    const proposalPksToUnsubmit = allInstrumentProposals.map(
      (fapInstrumentProposal) => fapInstrumentProposal.proposalPk
    );

    return this.dataSource
      .unsubmitInstrumentInFap(proposalPksToUnsubmit, args.instrumentId)
      .catch((error) => {
        return rejection(
          'Could not unsubmit instrument in FAP',
          { agent, args },
          error
        );
      });
  }

  @Authorized([Roles.USER_OFFICER, Roles.INSTRUMENT_SCIENTIST])
  async assignTechniqueProposalsToInstruments(
    agent: UserWithRole | null,
    args: AssignProposalsToInstrumentsArgs
  ): Promise<InstrumentsHasProposals | Rejection> {
    /*
    If the user is not a User Officer, ensure
    the status is currently Under Review.
    */
    const isUserOfficerOrApiToken =
      agent?.currentRole?.shortCode === Roles.USER_OFFICER ||
      agent?.isApiAccessToken;

    if (!isUserOfficerOrApiToken) {
      const proposal = await this.proposalDataSource.get(args.proposalPks[0]);

      if (!proposal) {
        return rejection(
          'Could not assign instrument: failed to retrieve proposal',
          {
            agent,
            args,
          }
        );
      }

      const proposalStatus =
        await this.statusDataSource.getStatusByWorkflowStatusId(
          proposal.workflowStatusId
        );
      if (proposalStatus?.id !== 'UNDER_REVIEW') {
        return rejection(
          'Could not assign instrument: forbidden current status',
          {
            agent,
            args,
            currentStatus: proposalStatus?.id,
          }
        );
      }
    }

    /*
    Ensure the instruments to be assigned belong
    to the technique of the proposal.
    */
    const techniquesWithProposal =
      await this.techniqueDataSource.getTechniquesByProposalPk(
        args.proposalPks[0]
      );

    if (!techniquesWithProposal || techniquesWithProposal.length < 1) {
      return rejection(
        'Could not assign instrument: failed to retrieve proposal techniques',
        {
          agent,
          args,
        }
      );
    }

    const instrumentWithTechnique =
      await this.techniqueDataSource.getInstrumentsByTechniqueIds(
        techniquesWithProposal.map((technique) => technique.id)
      );

    const isTechniqueProposal = instrumentWithTechnique.find(
      (instruments) => instruments.id === args.instrumentIds[0]
    )
      ? true
      : false;

    if (!isTechniqueProposal) {
      return rejection(
        'Could not assign instrument: instrument does not belong to proposal techniques',
        {
          agent,
          args,
        }
      );
    }

    return this.assignProposalsToInstrumentsInternal(agent, args);
  }
}
