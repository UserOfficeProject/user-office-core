import { inject, injectable } from 'tsyringe';

import { ProposalAuthorization } from './ProposalAuthorization';
import { UserAuthorization } from './UserAuthorization';
import { Tokens } from '../config/Tokens';
import { ProposalDataSource } from '../datasources/ProposalDataSource';
import { ProposalStatusQuestionnaire } from '../models/ProposalStatusQuestionnaire';
import { UserWithRole } from '../models/User';

/**
 * Who can read and answer a status questionnaire.
 *
 * - User officers can read and edit every status questionnaire.
 * - Otherwise the agent's current role must be the role the questionnaire
 *   belongs to, and the agent must be able to read the proposal.
 * - Editing is only possible before it is submitted and while the proposal
 *   is still in the workflow status the questionnaire belongs to.
 */
@injectable()
export class ProposalStatusQuestionnaireAuthorization {
  constructor(
    @inject(Tokens.ProposalDataSource)
    private proposalDataSource: ProposalDataSource,
    @inject(Tokens.ProposalAuthorization)
    private proposalAuth: ProposalAuthorization,
    @inject(Tokens.UserAuthorization) private userAuth: UserAuthorization
  ) {}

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

    if (agent.currentRole?.id !== questionnaire.roleId) {
      return false;
    }

    return this.proposalAuth.hasReadRights(agent, questionnaire.proposalPk);
  }

  async hasWriteRights(
    agent: UserWithRole | null,
    questionnaire: ProposalStatusQuestionnaire
  ): Promise<boolean> {
    if (questionnaire.submitted) {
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

    return this.hasReadRights(agent, questionnaire);
  }
}
