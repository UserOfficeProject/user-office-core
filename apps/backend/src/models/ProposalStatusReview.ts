export enum StatusReviewState {
  NOT_STARTED = 'NOT_STARTED',
  DRAFT = 'DRAFT',
  SUBMITTED = 'SUBMITTED',
}

/**
 * A review that a role is set to do in the proposal's current workflow
 * status, and how far it has got. Listed even when nobody has started it.
 */
export class ProposalStatusReview {
  constructor(
    public proposalPk: number,
    public workflowStatusId: number,
    public roleId: number,
    public name: string | null,
    public state: StatusReviewState
  ) {}
}
