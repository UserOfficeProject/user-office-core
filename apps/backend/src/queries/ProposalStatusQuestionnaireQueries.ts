import { GraphQLError } from 'graphql';
import { inject, injectable } from 'tsyringe';

import { ProposalAuthorization } from '../auth/ProposalAuthorization';
import { ProposalStatusQuestionnaireAuthorization } from '../auth/ProposalStatusQuestionnaireAuthorization';
import { Tokens } from '../config/Tokens';
import { ProposalDataSource } from '../datasources/ProposalDataSource';
import { ProposalStatusQuestionnaireDataSource } from '../datasources/ProposalStatusQuestionnaireDataSource';
import { QuestionaryDataSource } from '../datasources/QuestionaryDataSource';
import { WorkflowDataSource } from '../datasources/WorkflowDataSource';
import { Authorized } from '../decorators';
import { ProposalStatusQuestionnaire } from '../models/ProposalStatusQuestionnaire';
import { Questionary } from '../models/Questionary';
import { Roles } from '../models/Role';
import { UserWithRole } from '../models/User';
import { WorkflowStatusVisibleRole } from '../models/WorkflowStatusVisibleRole';

@injectable()
export default class ProposalStatusQuestionnaireQueries {
  constructor(
    @inject(Tokens.ProposalStatusQuestionnaireDataSource)
    public dataSource: ProposalStatusQuestionnaireDataSource,
    @inject(Tokens.ProposalDataSource)
    private proposalDataSource: ProposalDataSource,
    @inject(Tokens.WorkflowDataSource)
    private workflowDataSource: WorkflowDataSource,
    @inject(Tokens.QuestionaryDataSource)
    private questionaryDataSource: QuestionaryDataSource,
    @inject(Tokens.ProposalAuthorization)
    private proposalAuth: ProposalAuthorization,
    @inject(ProposalStatusQuestionnaireAuthorization)
    private statusQuestionnaireAuth: ProposalStatusQuestionnaireAuthorization
  ) {}

  @Authorized()
  async getStatusQuestionnaire(
    agent: UserWithRole | null,
    id: number
  ): Promise<ProposalStatusQuestionnaire | null> {
    const questionnaire = await this.dataSource.getStatusQuestionnaire(id);

    if (
      !questionnaire ||
      !(await this.statusQuestionnaireAuth.hasReadRights(agent, questionnaire))
    ) {
      return null;
    }

    return questionnaire;
  }

  /**
   * Status questionnaires on a proposal that the agent can read: all of
   * them for user officers, otherwise the ones of the agent's current role
   * and the submitted ones its role was picked to read.
   */
  @Authorized()
  async getStatusQuestionnairesForProposal(
    agent: UserWithRole | null,
    proposalPk: number
  ): Promise<ProposalStatusQuestionnaire[]> {
    if (!(await this.proposalAuth.hasReadRights(agent, proposalPk))) {
      return [];
    }

    const questionnaires = await this.dataSource.getStatusQuestionnaires({
      proposalPk,
    });

    if (agent?.currentRole?.shortCode === Roles.USER_OFFICER) {
      return questionnaires;
    }

    const readable = await Promise.all(
      questionnaires.map((questionnaire) =>
        this.statusQuestionnaireAuth.hasReadRights(agent, questionnaire)
      )
    );

    return questionnaires.filter((_, index) => readable[index]);
  }

  /**
   * The settings of the status questionnaire (template and name) the agent's
   * current role answers for the proposal in its current workflow status, if
   * any.
   */
  @Authorized()
  async getStatusQuestionnaireToAnswer(
    agent: UserWithRole | null,
    proposalPk: number
  ): Promise<WorkflowStatusVisibleRole | null> {
    const currentRole = agent?.currentRole;

    if (!currentRole || currentRole.shortCode === Roles.USER_OFFICER) {
      return null;
    }

    const proposal = await this.proposalDataSource.get(proposalPk);

    if (
      !proposal ||
      !(await this.proposalAuth.hasReadRights(agent, proposal))
    ) {
      return null;
    }

    const visibleRoles =
      await this.workflowDataSource.getWorkflowStatusVisibleRoles(
        proposal.workflowStatusId
      );

    return (
      visibleRoles.find(
        ({ roleId, templateId }) => roleId === currentRole.id && !!templateId
      ) ?? null
    );
  }

  /**
   * The name is read from the workflow status, so renaming a review there also
   * renames the ones already answered.
   */
  async getStatusQuestionnaireName(
    questionnaire: ProposalStatusQuestionnaire
  ): Promise<string | null> {
    const visibleRoles =
      await this.workflowDataSource.getWorkflowStatusVisibleRoles(
        questionnaire.workflowStatusId
      );

    return (
      visibleRoles.find(({ roleId }) => roleId === questionnaire.roleId)
        ?.questionnaireName ?? null
    );
  }

  @Authorized()
  async canEditStatusQuestionnaire(
    agent: UserWithRole | null,
    questionnaire: ProposalStatusQuestionnaire
  ): Promise<boolean> {
    return this.statusQuestionnaireAuth.hasWriteRights(agent, questionnaire);
  }

  async getQuestionary(questionaryId: number): Promise<Questionary> {
    const questionary =
      await this.questionaryDataSource.getQuestionary(questionaryId);

    if (!questionary) {
      throw new GraphQLError(
        'Unexpected error. Status questionnaire must have a questionary, but not found'
      );
    }

    return questionary;
  }
}
