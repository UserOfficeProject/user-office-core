import { Call } from '../models/Call';
import { InvitedProposal, Proposal, Proposals } from '../models/Proposal';
import { ProposalView } from '../models/ProposalView';
import { TechnicalReview } from '../models/TechnicalReview';
import { UserWithRole } from '../models/User';
import { UpdateTechnicalReviewAssigneeInput } from '../resolvers/mutations/UpdateTechnicalReviewAssigneeMutation';
import {
  UserProposalsFilter,
  OrderByCollection,
} from '../resolvers/types/User';
import { PaginationSortDirection } from '../utils/pagination';
import { ProposalsFilter } from './../resolvers/queries/ProposalsQuery';
export interface ProposalDataSource {
  getRequestedTime(proposalPk: number, instrumentId: number): Promise<number>;
  getProposalsFromView(
    filter?: ProposalsFilter,
    first?: number,
    offset?: number,
    sortField?: string,
    sortDirection?: string,
    searchText?: string,
    principleInvestigator?: number[],
    tags?: number[]
  ): Promise<{ totalCount: number; proposalViews: ProposalView[] }>;
  // Read
  get(primaryKey: number): Promise<Proposal | null>;
  getByQuestionaryId(questionaryId: number): Promise<Proposal | null>;
  getByPostAwardQuestionaryId(questionaryId: number): Promise<Proposal | null>;
  /**
   * Links a post award questionary to the proposal, unless the proposal already has one.
   * Returns the proposal as stored afterwards.
   */
  setPostAwardQuestionaryId(
    proposalPk: number,
    questionaryId: number
  ): Promise<Proposal | null>;
  getProposals(
    filter?: ProposalsFilter,
    first?: number,
    offset?: number,
    tags?: number[]
  ): Promise<{ totalCount: number; proposals: Proposal[] }>;
  getInstrumentScientistProposals(
    scientistId: UserWithRole,
    filter?: ProposalsFilter,
    first?: number,
    offset?: number
  ): Promise<{ totalCount: number; proposals: ProposalView[] }>;
  getUserProposals(
    id: number,
    filter?: UserProposalsFilter,
    first?: number,
    offset?: number,
    orderByCollection?: OrderByCollection[]
  ): Promise<{ userProposals: Proposal[]; totalCount: number }>;
  getProposalsByPks(pks: number[]): Promise<Proposal[]>;
  getProposalByVisitId(visitId: number): Promise<Proposal>;
  // Write
  create(
    proposer_id: number,
    call_id: number,
    questionary_id: number
  ): Promise<Proposal>;
  update(proposal: Proposal): Promise<Proposal>;
  updateProposalTechnicalReviewer(
    args: UpdateTechnicalReviewAssigneeInput
  ): Promise<TechnicalReview[]>;
  setProposalUsers(proposalPk: number, usersIds: number[]): Promise<void>;
  addProposalUser(proposalPk: number, userId: number): Promise<void>;
  submitProposal(
    primaryKey: number,
    referenceNumber?: string
  ): Promise<Proposal>;
  submitImportedProposal(
    primaryKey: number,
    referenceNumber: string,
    submittedDate: Date
  ): Promise<Proposal | null>;
  deleteProposal(primaryKey: number): Promise<Proposal>;
  getCount(callId: number): Promise<number>;
  cloneProposal(sourceProposal: Proposal, call: Call): Promise<Proposal>;
  changeProposalsWorkflowStatus(
    workflowStatusId: number,
    proposalPks: number[]
  ): Promise<Proposals>;
  getRelatedUsersOnProposals(id: number): Promise<number[]>;
  getProposalById(proposalId: string): Promise<Proposal | null>;
  doesProposalNeedTechReview(proposalPk: number): Promise<boolean>;
  getTechniqueScientistProposals(
    scientistId: UserWithRole,
    filter?: ProposalsFilter,
    first?: number,
    offset?: number,
    sortField?: string,
    sortDirection?: PaginationSortDirection,
    searchText?: string
  ): Promise<{ totalCount: number; proposals: ProposalView[] }>;
  getInvitedProposal(inviteId: number): Promise<InvitedProposal | null>;
}
