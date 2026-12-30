import { inject, injectable } from 'tsyringe';

import { Tokens } from '../../config/Tokens';
import { ProposalStatusQuestionnaireDataSource } from '../../datasources/ProposalStatusQuestionnaireDataSource';
import { UserWithRole } from '../../models/User';
import { ProposalStatusQuestionnaireAuthorization } from '../ProposalStatusQuestionnaireAuthorization';
import { QuestionaryAuthorizer } from '../QuestionaryAuthorization';

@injectable()
export class StatusQuestionnaireQuestionaryAuthorizer
  implements QuestionaryAuthorizer
{
  constructor(
    @inject(Tokens.ProposalStatusQuestionnaireDataSource)
    private dataSource: ProposalStatusQuestionnaireDataSource,
    @inject(ProposalStatusQuestionnaireAuthorization)
    private statusQuestionnaireAuth: ProposalStatusQuestionnaireAuthorization
  ) {}

  /**
   * Questionary auth follows the same rules as status questionnaire auth
   * */
  async hasReadRights(agent: UserWithRole | null, questionaryId: number) {
    const questionnaire =
      await this.dataSource.getStatusQuestionnaireByQuestionaryId(
        questionaryId
      );

    return (
      !!questionnaire &&
      (await this.statusQuestionnaireAuth.hasReadRights(agent, questionnaire))
    );
  }

  /**
   * Questionary auth follows the same rules as status questionnaire auth
   * */
  async hasWriteRights(agent: UserWithRole | null, questionaryId: number) {
    const questionnaire =
      await this.dataSource.getStatusQuestionnaireByQuestionaryId(
        questionaryId
      );

    return (
      !!questionnaire &&
      (await this.statusQuestionnaireAuth.hasWriteRights(agent, questionnaire))
    );
  }
}
