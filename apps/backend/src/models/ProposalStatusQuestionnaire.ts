/**
 * The questionnaire that one role answers for a proposal while the proposal
 * is in a workflow status. There is one shared copy per proposal, workflow
 * status and role.
 */
export class ProposalStatusQuestionnaire {
  constructor(
    public id: number,
    public proposalPk: number,
    public workflowStatusId: number,
    public roleId: number,
    public questionaryId: number,
    public submitted: boolean,
    public submittedBy: number | null,
    public submittedAt: Date | null,
    public createdAt: Date
  ) {}
}
