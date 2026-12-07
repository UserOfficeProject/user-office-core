import { logger } from '@user-office-software/duo-logger';
import { container, inject, injectable } from 'tsyringe';

import { ExperimentSafetyAuthorization } from '../auth/ExperimentSafetyAuthorization';
import { UserAuthorization } from '../auth/UserAuthorization';
import { Tokens } from '../config/Tokens';
import { CallDataSource } from '../datasources/CallDataSource';
import { ExperimentDataSource } from '../datasources/ExperimentDataSource';
import { ProposalDataSource } from '../datasources/ProposalDataSource';
import { QuestionaryDataSource } from '../datasources/QuestionaryDataSource';
import { SampleDataSource } from '../datasources/SampleDataSource';
import { TemplateDataSource } from '../datasources/TemplateDataSource';
import { WorkflowDataSource } from '../datasources/WorkflowDataSource';
import { Authorized, EventBus } from '../decorators';
import { experimentSafetyStatusActionEngine } from '../eventHandlers/workflowEntities/experiment/statusActionEngine';
import { Event } from '../events/event.enum';
import {
  Experiment,
  ExperimentHasSample,
  ExperimentStatus,
  InstrumentScientistDecisionEnum,
  ExperimentSafetyReviewerDecisionEnum,
} from '../models/Experiment';
import { isRejection, rejection, Rejection } from '../models/Rejection';
import { Roles } from '../models/Role';
import { TemplateGroupId } from '../models/Template';
import { UserWithRole } from '../models/User';
import { AddSampleToExperimentInput } from '../resolvers/mutations/AddSampleToExperimentMutation';
import { CloneExperimentSampleInput } from '../resolvers/mutations/CloneExperimentSampleMutation';
import { RemoveSampleFromExperimentInput } from '../resolvers/mutations/RemoveSampleFromExperimentMutation';
import { SubmitExperimentSafetyArgs } from '../resolvers/mutations/SubmitExperimentSafetyMutation';
import { UpdateExperimentSampleInput } from '../resolvers/mutations/UpdateExperimentSampleMutation';
import { ExperimentSafety } from '../resolvers/types/ExperimentSafety';
import { SampleDeclarationConfig } from '../resolvers/types/FieldConfig';
import { CloneUtils } from '../utils/CloneUtils';
import { ProposalAuthorization } from './../auth/ProposalAuthorization';
import { ChangeExperimentsSafetyStatusInput } from '../resolvers/mutations/ChangeExperimentsSafetyStatusMutation';

@injectable()
export default class ExperimentMutations {
  private experimentSafetyAuth = container.resolve(
    ExperimentSafetyAuthorization
  );
  private cloneUtils = container.resolve(CloneUtils);

  constructor(
    @inject(Tokens.ExperimentDataSource)
    private dataSource: ExperimentDataSource,
    @inject(Tokens.ProposalDataSource)
    private proposalDataSource: ProposalDataSource,
    @inject(Tokens.QuestionaryDataSource)
    private questionaryDataSource: QuestionaryDataSource,
    @inject(Tokens.CallDataSource)
    private callDataSource: CallDataSource,
    @inject(Tokens.SampleDataSource)
    private sampleDataSource: SampleDataSource,
    @inject(Tokens.TemplateDataSource)
    private templateDataSource: TemplateDataSource,
    @inject(Tokens.WorkflowDataSource)
    private workflowDataSource: WorkflowDataSource,
    @inject(Tokens.UserAuthorization) private userAuth: UserAuthorization,
    @inject(Tokens.ProposalAuthorization)
    private proposalAuth: ProposalAuthorization
  ) {}

  @Authorized()
  async createExperimentSafety(
    agent: UserWithRole | null,
    experimentPk: number
  ): Promise<ExperimentSafety | Rejection> {
    const experiment = await this.dataSource.getExperiment(experimentPk);

    if (!experiment) {
      return rejection(
        'Can not create Experiment Safety, because experiment does not exist'
      );
    }

    // Check if the Proposal exists
    const proposal = await this.proposalDataSource.get(experiment.proposalPk);
    if (!proposal) {
      return rejection(
        'Can not create Experiment Safety for an experiment that is not connected to a valid Proposal'
      );
    }

    // Check the authenticity of the User
    const canReadProposal =
      this.userAuth.isApiToken(agent) ||
      (await this.proposalAuth.hasReadRights(agent, proposal));
    if (canReadProposal === false) {
      return rejection(
        'User is not authorized to create Experiment Safety for this experiment'
      );
    }

    // Check if the Experiment is completed
    if (experiment.status !== ExperimentStatus.ACTIVE) {
      return rejection(
        'Can not create Experiment Safety, because the experiment is not active'
      );
    }

    // Cannot create Experiment Safety if the Experiment is Active, but already started
    if (experiment.startsAt < new Date()) {
      return rejection(
        'Can not create Experiment Safety, because the experiment has already started'
      );
    }

    const experimentSafety =
      await this.dataSource.getExperimentSafetyByExperimentPk(experimentPk);

    if (experimentSafety) {
      return rejection('Experiment Safety already exists for this experiment');
    }

    const call = (await this.callDataSource.getCall(proposal.callId))!;
    if (!call.esiTemplateId) {
      return rejection(
        'Can not create Experiment Safety, because system has no Experiment Safety template configured'
      );
    }

    if (!call.experimentWorkflowId) {
      return rejection(
        'Can not create Experiment Safety, because system has no Experiment Workflow configured'
      );
    }

    const experimentSafetyInitialWorkflowStatus =
      await this.workflowDataSource.getInitialWorkflowStatus(
        call.experimentWorkflowId
      );
    if (!experimentSafetyInitialWorkflowStatus) {
      return rejection(
        'Can not create Experiment Safety, because system has no default status for Experiment Safety'
      );
    }

    const newEsiQuestionary = await this.questionaryDataSource.create(
      agent!.id,
      call.esiTemplateId
    );
    // Copying the answers from the Proposal Questionary to the new Experiment Safety(Proposal ESI) Questionary
    await this.questionaryDataSource.copyAnswers(
      proposal.questionaryId,
      newEsiQuestionary.questionaryId
    );

    return await this.dataSource.createExperimentSafety(
      experimentPk,
      newEsiQuestionary.questionaryId,
      agent!.id,
      experimentSafetyInitialWorkflowStatus.workflowStatusId
    );
  }

  @EventBus(Event.EXPERIMENT_ESF_SUBMITTED)
  @Authorized()
  async submitExperimentSafety(
    agent: UserWithRole | null,
    args: SubmitExperimentSafetyArgs
  ): Promise<ExperimentSafety | Rejection> {
    if (
      args.isSubmitted === false &&
      !(this.userAuth.isApiToken(agent) || this.userAuth.isUserOfficer(agent))
    ) {
      return rejection(
        'Can not update Experiment Safety, it is not allowed to change Experiment Safety once it has been submitted'
      );
    }

    return this.dataSource.updateExperimentSafety(args.experimentSafetyPk, {
      esiQuestionarySubmittedAt: args.isSubmitted ? new Date() : null,
    });
  }

  @Authorized([
    Roles.USER_OFFICER,
    Roles.EXPERIMENT_SAFETY_REVIEWER,
    Roles.INSTRUMENT_SCIENTIST,
  ])
  async reviewExperimentSafety(
    user: UserWithRole | null,
    args: SubmitExperimentSafetyArgs
  ) {
    if (!user) {
      return rejection('User not found');
    }

    const { experimentSafetyPk } = args;

    const experimentSafety =
      await this.dataSource.getExperimentSafety(experimentSafetyPk);

    if (!experimentSafety) {
      return rejection('No experiment safety found');
    }

    // Check if the Safety Review is already started
    if (experimentSafety.safetyReviewQuestionaryId) {
      return experimentSafety;
    }

    // Create questionary for the active template for Experiment Safety Review
    const activeExperimentSafetyReviewTemplateId =
      await this.templateDataSource.getActiveTemplateId(
        TemplateGroupId.EXPERIMENT_SAFETY_REVIEW
      );

    if (!activeExperimentSafetyReviewTemplateId) {
      return rejection('No active experiment safety review template found');
    }

    const experimentSafetyReviewQuestionary =
      await this.questionaryDataSource.create(
        user.id,
        activeExperimentSafetyReviewTemplateId
      );

    return this.dataSource.updateExperimentSafety(experimentSafetyPk, {
      safetyReviewQuestionaryId:
        experimentSafetyReviewQuestionary.questionaryId,
    });
  }

  @EventBus(Event.EXPERIMENT_SAFETY_MANAGEMENT_DECISION_SUBMITTED_BY_IS)
  @Authorized([Roles.INSTRUMENT_SCIENTIST])
  async submitInstrumentScientistExperimentSafetyReview(
    user: UserWithRole | null,
    args: {
      experimentSafetyPk: number;
      decision: InstrumentScientistDecisionEnum | null;
      comment: string | null;
    }
  ): Promise<ExperimentSafety | Rejection> {
    if (!user) {
      return rejection('User not found');
    }

    const { experimentSafetyPk, decision, comment } = args;

    const experimentSafety =
      await this.dataSource.getExperimentSafety(experimentSafetyPk);

    if (!experimentSafety) {
      return rejection('No experiment safety found');
    }

    // Check if the experiment safety has been reviewed already
    if (experimentSafety.esiQuestionarySubmittedAt === null) {
      return rejection('Experiment safety has not been submitted yet');
    }

    return this.dataSource.updateExperimentSafety(experimentSafetyPk, {
      instrumentScientistDecision: decision,
      instrumentScientistComment: comment,
      reviewedBy: user.id,
    });
  }

  @EventBus(Event.EXPERIMENT_SAFETY_MANAGEMENT_DECISION_SUBMITTED_BY_ESR)
  @Authorized([Roles.EXPERIMENT_SAFETY_REVIEWER, Roles.USER_OFFICER])
  async submitExperimentSafetyReviewerExperimentSafetyReview(
    user: UserWithRole | null,
    args: {
      experimentSafetyPk: number;
      decision: ExperimentSafetyReviewerDecisionEnum | null;
      comment: string | null;
    }
  ): Promise<ExperimentSafety | Rejection> {
    if (!user) {
      return rejection('User not found');
    }
    const { experimentSafetyPk, decision, comment } = args;

    const experimentSafety =
      await this.dataSource.getExperimentSafety(experimentSafetyPk);

    if (!experimentSafety) {
      return rejection('No experiment safety found');
    }

    // Check if the experiment safety has been reviewed already
    if (experimentSafety.esiQuestionarySubmittedAt === null) {
      return rejection('Experiment safety has not been submitted yet');
    }

    return this.dataSource.updateExperimentSafety(experimentSafetyPk, {
      experimentSafetyReviewerDecision: decision,
      experimentSafetyReviewerComment: comment,
      reviewedBy: user.id,
    });
  }

  @Authorized()
  async addSampleToExperiment(
    agent: UserWithRole | null,
    args: AddSampleToExperimentInput
  ): Promise<ExperimentHasSample | Rejection> {
    const experiment = await this.dataSource.getExperiment(args.experimentPk);
    if (!experiment) {
      return rejection('No experiment found');
    }
    const proposal = await this.proposalDataSource.get(experiment.proposalPk);
    if (!proposal) {
      return rejection('No proposal found', { args });
    }

    const proposalQuestionary = await this.questionaryDataSource.getQuestionary(
      proposal.questionaryId
    );
    if (!proposalQuestionary) {
      return rejection('No proposal questionary found', { args });
    }

    const experimentSafety =
      await this.dataSource.getExperimentSafetyByExperimentPk(
        args.experimentPk
      );

    if (!experimentSafety) {
      return rejection('No experiment safety found', { args });
    }
    const hasAccessRights =
      this.userAuth.isApiToken(agent) ||
      (await this.experimentSafetyAuth.hasWriteRights(
        agent,
        experimentSafety.experimentSafetyPk
      ));
    if (hasAccessRights === false) {
      return rejection(
        'User does not have permission to attach samples to the experiment',
        {
          args,
        }
      );
    }

    // Fetching the Sample
    const sample = await this.sampleDataSource.getSample(args.sampleId);
    if (!sample) {
      return rejection('No sample found', { args });
    }

    const questionTemplateRel =
      await this.templateDataSource.getQuestionTemplateRelation(
        sample.questionId,
        proposalQuestionary.templateId
      );
    if (!questionTemplateRel) {
      return rejection('No question found', { args });
    }
    const templateId = (questionTemplateRel.config as SampleDeclarationConfig)
      .esiTemplateId;
    if (!templateId) {
      return rejection('Esi template is not defined', { args });
    }
    // Creating a new Questionary for the Sample using the ESI Template
    const newQuestionary = await this.questionaryDataSource.create(
      agent!.id,
      templateId!
    );
    // Copying the answers from the Sample Questionary to the new Sample ESI Questionary
    await this.questionaryDataSource.copyAnswers(
      sample.questionaryId,
      newQuestionary.questionaryId
    );

    return this.dataSource.addSampleToExperiment(
      args.experimentPk,
      args.sampleId,
      newQuestionary.questionaryId
    );
  }

  @Authorized()
  async removeSampleFromExperiment(
    agent: UserWithRole | null,
    args: RemoveSampleFromExperimentInput
  ): Promise<ExperimentHasSample | Rejection> {
    const experiment = await this.dataSource.getExperiment(args.experimentPk);
    if (!experiment) {
      return rejection('No experiment found');
    }

    const experimentSafety =
      await this.dataSource.getExperimentSafetyByExperimentPk(
        args.experimentPk
      );

    if (!experimentSafety) {
      return rejection('No experiment safety found');
    }

    const hasAccessRights =
      this.userAuth.isApiToken(agent) ||
      (await this.experimentSafetyAuth.hasWriteRights(
        agent,
        experimentSafety.experimentSafetyPk
      ));
    if (hasAccessRights === false) {
      return rejection(
        'User does not have permission to remove samples from the experiment',
        {
          args,
        }
      );
    }

    return this.dataSource.removeSampleFromExperiment(
      args.experimentPk,
      args.sampleId
    );
  }

  @Authorized()
  async updateExperimentSample(
    agent: UserWithRole | null,
    args: UpdateExperimentSampleInput
  ): Promise<ExperimentHasSample | Rejection> {
    const experiment = await this.dataSource.getExperiment(args.experimentPk);
    if (!experiment) {
      return rejection('No experiment found');
    }

    const experimentSafety =
      await this.dataSource.getExperimentSafetyByExperimentPk(
        args.experimentPk
      );

    if (!experimentSafety) {
      return rejection('No experiment safety found');
    }

    const hasAccessRights =
      this.userAuth.isApiToken(agent) ||
      (await this.experimentSafetyAuth.hasWriteRights(
        agent,
        experimentSafety.experimentSafetyPk
      ));
    if (!hasAccessRights) {
      return rejection(
        'User does not have permission to update samples in the experiment',
        {
          args,
        }
      );
    }

    return this.dataSource.updateExperimentSample(
      args.experimentPk,
      args.sampleId,
      !!args.isSubmitted
    );
  }

  @Authorized([Roles.USER_OFFICER])
  async updateExperiment(
    agent: UserWithRole | null,
    args: {
      experimentPk: number;
      notes: string | null;
    }
  ): Promise<Experiment | Rejection> {
    const experiment = await this.dataSource.updateExperiment(
      args.experimentPk,
      args.notes
    );

    if (!experiment) {
      return rejection(
        'Can not update experiment, because experiment does not exist',
        { args }
      );
    }

    return experiment;
  }

  @Authorized()
  async cloneExperimentSample(
    agent: UserWithRole | null,
    args: CloneExperimentSampleInput
  ): Promise<ExperimentHasSample | Rejection> {
    const experimentSample = await this.dataSource.getExperimentSample(
      args.experimentPk,
      args.sampleId
    );
    if (!experimentSample) {
      return rejection('No experiment sample found');
    }

    const experiment = await this.dataSource.getExperiment(args.experimentPk);
    if (!experiment) {
      return rejection('No experiment found');
    }

    const experimentSafety =
      await this.dataSource.getExperimentSafetyByExperimentPk(
        args.experimentPk
      );

    if (!experimentSafety) {
      return rejection('No experiment safety found');
    }

    const hasAccessRights =
      this.userAuth.isApiToken(agent) ||
      (await this.experimentSafetyAuth.hasWriteRights(
        agent,
        experimentSafety.experimentSafetyPk
      ));
    if (!hasAccessRights) {
      return rejection(
        'User does not have permission to clone samples in the experiment',
        {
          args,
        }
      );
    }

    return this.cloneUtils.cloneExperimentSample(experimentSample, {
      experimentSafety: {
        isEsiSubmitted: false,
      },
      sample: {
        isPostProposalSubmission: true,
        title: args.newSampleTitle,
      },
    });
  }

  private async processExperimentsSafetyStatusChange(
    agent: UserWithRole | null,
    args: ChangeExperimentsSafetyStatusInput
  ): Promise<ExperimentSafety[] | Rejection> {
    const {
      workflowStatusId: statusId,
      experimentSafetyPks,
      statusActionsWorkflowConnectionId,
    } = args;

    const result = await this.dataSource.changeExperimentSafetyWorkflowStatus(
      statusId,
      experimentSafetyPks
    );

    if (result.length === experimentSafetyPks.length) {
      // Only run status actions if a specific workflow connection was provided
      if (statusActionsWorkflowConnectionId) {
        const fullExperimentsSafety = await Promise.all(
          experimentSafetyPks.map(async (experimentSafetyPk) => {
            const fullExperimentSafety = result.find(
              (updateExperimentSafety) =>
                updateExperimentSafety.experimentSafetyPk === experimentSafetyPk
            );

            if (!fullExperimentSafety) {
              logger.logError(
                'Full experiment safety not found after status change',
                { experimentSafetyPk, statusId }
              );

              return null;
            }

            const experiment = await this.dataSource.getExperiment(
              fullExperimentSafety.experimentPk
            );

            if (!experiment) {
              logger.logError('Experiment not found for experiment safety', {
                experimentSafetyPk,
                experimentPk: fullExperimentSafety.experimentPk,
              });

              return null;
            }

            const proposal = await this.proposalDataSource.get(
              experiment.proposalPk
            );

            if (!proposal) {
              logger.logError('Proposal not found for experiment', {
                experimentSafetyPk,
                experimentPk: experiment.experimentPk,
                proposalPk: experiment.proposalPk,
              });

              return null;
            }

            const experimentSafetyWorkflow =
              await this.callDataSource.getExperimentWorkflowByCall(
                proposal.callId
              );

            if (!experimentSafetyWorkflow) {
              return rejection(
                `No experiment workflow found for the specific proposal call with id: ${proposal.callId}`,
                {
                  agent,
                  args,
                }
              );
            }

            return {
              experimentSafety: fullExperimentSafety,
              workflowStatusConnectionId: statusActionsWorkflowConnectionId,
            };
          })
        );

        const statusEngineReadyExperimentsSafety = fullExperimentsSafety.filter(
          (
            item
          ): item is {
            experimentSafety: ExperimentSafety;
            workflowStatusConnectionId: number;
          } => item != null && !isRejection(item)
        );

        if (
          statusEngineReadyExperimentsSafety.length !==
          experimentSafetyPks.length
        ) {
          return rejection(
            'Could not fetch required data for all experiment safeties after status change',
            { experimentSafetyPks, fullExperimentsSafety }
          );
        }

        // NOTE: After experiment safety status change we need to run the status engine and execute the actions on the selected status.
        experimentSafetyStatusActionEngine(statusEngineReadyExperimentsSafety);
      }
    } else {
      return rejection(
        'Could not change statuses to all of the selected experiment safeties',
        {
          result,
        }
      );
    }

    return (
      result || rejection('Can not change experiment safety status', { result })
    );
  }

  @EventBus(Event.EXPERIMENT_SAFETY_STATUS_CHANGED_BY_USER)
  @Authorized([Roles.USER_OFFICER])
  async changeExperimentsSafetyStatus(
    agent: UserWithRole | null,
    args: ChangeExperimentsSafetyStatusInput
  ): Promise<ExperimentSafety[] | Rejection> {
    return this.processExperimentsSafetyStatusChange(agent, args);
  }
}
