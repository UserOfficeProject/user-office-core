import { inject, injectable } from 'tsyringe';

import { Tokens } from '../../config/Tokens';
import { ProposalDataSource } from '../../datasources/ProposalDataSource';
import { UserWithRole } from '../../models/User';
import { ProposalAuthorization } from '../ProposalAuthorization';
import { QuestionaryAuthorizer } from '../QuestionaryAuthorization';

@injectable()
export class PostAwardQuestionaryAuthorizer implements QuestionaryAuthorizer {
  constructor(
    @inject(Tokens.ProposalDataSource)
    private proposalDataSource: ProposalDataSource,
    @inject(Tokens.ProposalAuthorization)
    private proposalAuth: ProposalAuthorization
  ) {}

  /**
   * Anyone who can read the proposal can read its post award answers
   * @param agent User
   * @param questionaryId Questionary id
   * @returns true if the user has read rights on the proposal
   */
  async hasReadRights(agent: UserWithRole | null, questionaryId: number) {
    const proposal =
      await this.proposalDataSource.getByPostAwardQuestionaryId(questionaryId);
    if (!proposal) {
      return false;
    }

    return this.proposalAuth.hasReadRights(agent, proposal);
  }

  /**
   * Check if the user can edit the post award answers of the proposal
   * @param agent User
   * @param questionaryId Questionary id
   * @returns true if the user has write rights on the post award answers
   */
  async hasWriteRights(agent: UserWithRole | null, questionaryId: number) {
    const proposal =
      await this.proposalDataSource.getByPostAwardQuestionaryId(questionaryId);
    if (!proposal) {
      return false;
    }

    return this.proposalAuth.hasPostAwardWriteRights(agent, proposal);
  }
}
