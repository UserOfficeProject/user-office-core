import { ProposalStatusQuestionnaire } from '../models/ProposalStatusQuestionnaire';

export interface ProposalStatusQuestionnaireDataSource {
  getStatusQuestionnaire(
    id: number
  ): Promise<ProposalStatusQuestionnaire | null>;
  getStatusQuestionnaireByQuestionaryId(
    questionaryId: number
  ): Promise<ProposalStatusQuestionnaire | null>;
  getStatusQuestionnaires(filter: {
    proposalPk: number;
    roleId?: number;
    workflowStatusId?: number;
  }): Promise<ProposalStatusQuestionnaire[]>;
  createStatusQuestionnaire(args: {
    proposalPk: number;
    workflowStatusId: number;
    roleId: number;
    questionaryId: number;
  }): Promise<ProposalStatusQuestionnaire>;
  submitStatusQuestionnaire(
    id: number,
    submittedBy: number
  ): Promise<ProposalStatusQuestionnaire>;
}
