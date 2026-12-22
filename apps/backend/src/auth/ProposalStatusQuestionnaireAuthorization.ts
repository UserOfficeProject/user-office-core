import { inject, injectable } from 'tsyringe';

import { ProposalAuthorization } from './ProposalAuthorization';
import { UserAuthorization } from './UserAuthorization';
import { Tokens } from '../config/Tokens';
import { ProposalDataSource } from '../datasources/ProposalDataSource';
import { WorkflowDataSource } from '../datasources/WorkflowDataSource';
import { ProposalStatusQuestionnaire } from '../models/ProposalStatusQuestionnaire';
import { Roles } from '../models/Role';
import { UserWithRole } from '../models/User';

/**
 * Who can read and answer a status questionnaire.
 *
 * - User officers can read and edit every status questionnaire.
 * - The role the questionnaire belongs to can read and answer it.
 * - Roles picked as answer readers for that role on the workflow status can
 *   read it once it is submitted. The User role can not be a reader.
 * - Anyone but a user officer must also be able to read the proposal.
 * - Editing is only possible before it is submitted and while the proposal
 *   is still in the workflow status the questionnaire belongs to.
 */
@injectable()
export class ProposalStatusQuestionnaireAuthorization {
  constructor(
    @inject(Tokens.ProposalDataSource)
    private proposalDataSource: ProposalDataSource,
    @inject(Tokens.WorkflowDataSource)
    private workflowDataSource: WorkflowDataSource,
    @inject(Tokens.ProposalAuthorization)
    private proposalAuth: ProposalAuthorization,
    @inject(Tokens.UserAuthorization) private userAuth: UserAuthorization
  ) {}

  private isAnsweringRole(
    agent: UserWithRole,
    questionnaire: ProposalStatusQuestionnaire
  ) {
    return agent.currentRole?.id === questionnaire.roleId;
  }

  private async isAnswerReader(
    agent: UserWithRole,
    questionnaire: ProposalStatusQuestionnaire
  ) {
    const currentRoleId = agent.currentRole?.id;

    // Applicants never read other roles' answers, even if the role was picked
    if (
      !currentRoleId ||
      !questionnaire.submitted ||
      agent.currentRole?.shortCode === Roles.USER
    ) {
      return false;
    }

    const answeringRole = (
      await this.workflowDataSource.getWorkflowStatusVisibleRoles(
        questionnaire.workflowStatusId
      )
    ).find((visibleRole) => visibleRole.roleId === questionnaire.roleId);

    return !!answeringRole?.answerReaderRoleIds.includes(currentRoleId);
  }

  async hasReadRights(
    agent: UserWithRole | null,
    questionnaire: ProposalStatusQuestionnaire
  ): Promise<boolean> {
    if (!agent) {
      return false;
    }

    if (this.userAuth.isUserOfficer(agent)) {
      return true;
    }

    if (
      !this.isAnsweringRole(agent, questionnaire) &&
      !(await this.isAnswerReader(agent, questionnaire))
    ) {
      return false;
    }

    return this.proposalAuth.hasReadRights(agent, questionnaire.proposalPk);
  }

  async hasWriteRights(
    agent: UserWithRole | null,
    questionnaire: ProposalStatusQuestionnaire
  ): Promise<boolean> {
    if (!agent || questionnaire.submitted) {
      return false;
    }

    const proposal = await this.proposalDataSource.get(
      questionnaire.proposalPk
    );

    if (
      !proposal ||
      proposal.workflowStatusId !== questionnaire.workflowStatusId
    ) {
      return false;
    }

    if (this.userAuth.isUserOfficer(agent)) {
      return true;
    }

    // Readers of the answers can never change them
    return (
      this.isAnsweringRole(agent, questionnaire) &&
      this.proposalAuth.hasReadRights(agent, proposal)
    );
  }
}
