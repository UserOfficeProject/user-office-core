import { GraphQLError } from 'graphql';

import { ProposalStatusQuestionnaire } from '../../models/ProposalStatusQuestionnaire';
import { ProposalStatusQuestionnaireDataSource } from '../ProposalStatusQuestionnaireDataSource';
import database from './database';

type ProposalStatusQuestionnaireRecord = {
  proposal_status_questionnaire_id: number;
  proposal_pk: number;
  workflow_status_id: number;
  role_id: number;
  questionary_id: number;
  submitted: boolean;
  submitted_by: number | null;
  submitted_at: Date | null;
  created_at: Date;
};

const createProposalStatusQuestionnaireObject = (
  record: ProposalStatusQuestionnaireRecord
) =>
  new ProposalStatusQuestionnaire(
    record.proposal_status_questionnaire_id,
    record.proposal_pk,
    record.workflow_status_id,
    record.role_id,
    record.questionary_id,
    record.submitted,
    record.submitted_by,
    record.submitted_at,
    record.created_at
  );

export default class PostgresProposalStatusQuestionnaireDataSource
  implements ProposalStatusQuestionnaireDataSource
{
  async getStatusQuestionnaire(
    id: number
  ): Promise<ProposalStatusQuestionnaire | null> {
    const record: ProposalStatusQuestionnaireRecord | undefined =
      await database('proposal_status_questionnaires')
        .select('*')
        .where('proposal_status_questionnaire_id', id)
        .first();

    return record ? createProposalStatusQuestionnaireObject(record) : null;
  }

  async getStatusQuestionnaireByQuestionaryId(
    questionaryId: number
  ): Promise<ProposalStatusQuestionnaire | null> {
    const record: ProposalStatusQuestionnaireRecord | undefined =
      await database('proposal_status_questionnaires')
        .select('*')
        .where('questionary_id', questionaryId)
        .first();

    return record ? createProposalStatusQuestionnaireObject(record) : null;
  }

  async getStatusQuestionnaires(filter: {
    proposalPk: number;
    roleId?: number;
    workflowStatusId?: number;
  }): Promise<ProposalStatusQuestionnaire[]> {
    const records: ProposalStatusQuestionnaireRecord[] = await database(
      'proposal_status_questionnaires'
    )
      .select('*')
      .where('proposal_pk', filter.proposalPk)
      .modify((query) => {
        if (filter.roleId !== undefined) {
          query.where('role_id', filter.roleId);
        }
        if (filter.workflowStatusId !== undefined) {
          query.where('workflow_status_id', filter.workflowStatusId);
        }
      })
      .orderBy('created_at', 'asc');

    return records.map(createProposalStatusQuestionnaireObject);
  }

  async createStatusQuestionnaire(args: {
    proposalPk: number;
    workflowStatusId: number;
    roleId: number;
    questionaryId: number;
  }): Promise<ProposalStatusQuestionnaire> {
    const [record]: ProposalStatusQuestionnaireRecord[] = await database(
      'proposal_status_questionnaires'
    )
      .insert({
        proposal_pk: args.proposalPk,
        workflow_status_id: args.workflowStatusId,
        role_id: args.roleId,
        questionary_id: args.questionaryId,
      })
      .returning('*');

    if (!record) {
      throw new GraphQLError('Could not create status questionnaire');
    }

    return createProposalStatusQuestionnaireObject(record);
  }

  async submitStatusQuestionnaire(
    id: number,
    submittedBy: number
  ): Promise<ProposalStatusQuestionnaire> {
    const [record]: ProposalStatusQuestionnaireRecord[] = await database(
      'proposal_status_questionnaires'
    )
      .update({
        submitted: true,
        submitted_by: submittedBy,
        submitted_at: new Date(),
      })
      .where('proposal_status_questionnaire_id', id)
      .returning('*');

    if (!record) {
      throw new GraphQLError('Could not submit status questionnaire');
    }

    return createProposalStatusQuestionnaireObject(record);
  }
}
