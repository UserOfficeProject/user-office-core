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
import { rejection, Rejection } from '../models/Rejection';
import { Roles } from '../models/Role';
import { UserWithRole } from '../models/User';

@injectable()
export default class ProposalStatusQuestionnaireMutations {
  constructor(
    @inject(Tokens.ProposalStatusQuestionnaireDataSource)
    private dataSource: ProposalStatusQuestionnaireDataSource,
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

  /**
   * Returns the shared questionnaire that the agent's current role answers
   * for the proposal in its current workflow status, creating it the first
   * time someone with the role opens it.
   */
  @Authorized()
  async startStatusQuestionnaire(
    agent: UserWithRole | null,
    proposalPk: number
  ): Promise<ProposalStatusQuestionnaire | Rejection> {
    const currentRole = agent?.currentRole;

    if (
      !agent ||
      !currentRole ||
      currentRole.shortCode === Roles.USER_OFFICER
    ) {
      return rejection(
        'Only the role picked on the workflow status can start its questionnaire',
        { proposalPk }
      );
    }

    const proposal = await this.proposalDataSource.get(proposalPk);

    if (
      !proposal ||
      !(await this.proposalAuth.hasReadRights(agent, proposal))
    ) {
      return rejection('Proposal not found or not visible', { proposalPk });
    }

    const visibleRole = (
      await this.workflowDataSource.getWorkflowStatusVisibleRoles(
        proposal.workflowStatusId
      )
    ).find((role) => role.roleId === currentRole.id);

    if (!visibleRole?.templateId) {
      return rejection(
        'There is no questionnaire for this role in the current status',
        { proposalPk, roleId: currentRole.id }
      );
    }

    const filter = {
      proposalPk,
      workflowStatusId: proposal.workflowStatusId,
      roleId: currentRole.id,
    };

    const [existing] = await this.dataSource.getStatusQuestionnaires(filter);
    if (existing) {
      return existing;
    }

    const questionary = await this.questionaryDataSource.create(
      agent.id,
      visibleRole.templateId
    );

    try {
      return await this.dataSource.createStatusQuestionnaire({
        ...filter,
        questionaryId: questionary.questionaryId,
      });
    } catch (error) {
      // Someone with the same role started it at the same time
      const [created] = await this.dataSource.getStatusQuestionnaires(filter);
      if (created) {
        await this.questionaryDataSource.delete(questionary.questionaryId);

        return created;
      }

      return rejection(
        'Could not start status questionnaire',
        { proposalPk },
        error
      );
    }
  }

  @Authorized()
  async submitStatusQuestionnaire(
    agent: UserWithRole | null,
    id: number
  ): Promise<ProposalStatusQuestionnaire | Rejection> {
    const questionnaire = await this.dataSource.getStatusQuestionnaire(id);

    if (
      !agent ||
      !questionnaire ||
      !(await this.statusQuestionnaireAuth.hasWriteRights(agent, questionnaire))
    ) {
      return rejection('Can not submit status questionnaire', { id });
    }

    return this.dataSource.submitStatusQuestionnaire(id, agent.id);
  }
}
