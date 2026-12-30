import { ProposalStatusQuestionnaire } from '../../models/ProposalStatusQuestionnaire';
import { ProposalStatusQuestionnaireDataSource } from '../ProposalStatusQuestionnaireDataSource';

export class ProposalStatusQuestionnaireDataSourceMock
  implements ProposalStatusQuestionnaireDataSource
{
  private questionnaires: ProposalStatusQuestionnaire[] = [];

  public init() {
    this.questionnaires = [];
  }

  async getStatusQuestionnaire(id: number) {
    return this.questionnaires.find((q) => q.id === id) ?? null;
  }

  async getStatusQuestionnaireByQuestionaryId(questionaryId: number) {
    return (
      this.questionnaires.find((q) => q.questionaryId === questionaryId) ?? null
    );
  }

  async getStatusQuestionnaires(filter: {
    proposalPk: number;
    roleId?: number;
    workflowStatusId?: number;
  }) {
    return this.questionnaires.filter(
      (q) =>
        q.proposalPk === filter.proposalPk &&
        (filter.roleId === undefined || q.roleId === filter.roleId) &&
        (filter.workflowStatusId === undefined ||
          q.workflowStatusId === filter.workflowStatusId)
    );
  }

  async createStatusQuestionnaire(args: {
    proposalPk: number;
    workflowStatusId: number;
    roleId: number;
    questionaryId: number;
  }) {
    const questionnaire = new ProposalStatusQuestionnaire(
      this.questionnaires.length + 1,
      args.proposalPk,
      args.workflowStatusId,
      args.roleId,
      args.questionaryId,
      false,
      null,
      null,
      new Date()
    );
    this.questionnaires.push(questionnaire);

    return questionnaire;
  }

  async submitStatusQuestionnaire(id: number, submittedBy: number) {
    const questionnaire = this.questionnaires.find((q) => q.id === id);
    if (!questionnaire) {
      throw new Error('Not found');
    }
    questionnaire.submitted = true;
    questionnaire.submittedBy = submittedBy;
    questionnaire.submittedAt = new Date();

    return questionnaire;
  }
}
