import { inject, injectable } from 'tsyringe';

import { Tokens } from '../config/Tokens';
import { CallDataSource } from '../datasources/CallDataSource';
import { DataAccessUsersDataSource } from '../datasources/DataAccessUsersDataSource';
import { FapDataSource } from '../datasources/FapDataSource';
import { InstrumentDataSource } from '../datasources/InstrumentDataSource';
import { ProposalDataSource } from '../datasources/ProposalDataSource';
import { ReviewDataSource } from '../datasources/ReviewDataSource';
import { RoleDataSource } from '../datasources/RoleDataSource';
import { StatusDataSource } from '../datasources/StatusDataSource';
import { TagDataSource } from '../datasources/TagDataSource';
import { VisitDataSource } from '../datasources/VisitDataSource';
import { WorkflowDataSource } from '../datasources/WorkflowDataSource';
import { Roles } from '../models/Role';
import { ProposalStatusDefaultShortCodes } from '../models/Status';
import { UserWithRole, UserJWT } from '../models/User';
import { Proposal } from '../resolvers/types/Proposal';
import { UserDataSource } from './../datasources/UserDataSource';
import { UserAuthorization } from './UserAuthorization';

@injectable()
export class ProposalAuthorization {
  constructor(
    @inject(Tokens.ProposalDataSource)
    private proposalDataSource: ProposalDataSource,
    @inject(Tokens.UserDataSource)
    private userDataSource: UserDataSource,
    @inject(Tokens.ReviewDataSource)
    private reviewDataSource: ReviewDataSource,
    @inject(Tokens.FapDataSource)
    private fapDataSource: FapDataSource,
    @inject(Tokens.VisitDataSource)
    private visitDataSource: VisitDataSource,
    @inject(Tokens.CallDataSource)
    private callDataSource: CallDataSource,
    @inject(Tokens.StatusDataSource)
    private statusDataSource: StatusDataSource,
    @inject(Tokens.TagDataSource)
    private tagDataSource: TagDataSource,
    @inject(Tokens.RoleDataSource)
    private roleDataSource: RoleDataSource,
    @inject(Tokens.InstrumentDataSource)
    private instrumentDataSource: InstrumentDataSource,
    @inject(Tokens.DataAccessUsersDataSource)
    private dataAccessUsersDataSource: DataAccessUsersDataSource,
    @inject(Tokens.WorkflowDataSource)
    private workflowDataSource: WorkflowDataSource,
    @inject(Tokens.UserAuthorization) protected userAuth: UserAuthorization
  ) {}

  /**
   * Role visibility set on the proposal's current workflow status.
   *
   * - 'default': no roles picked on the status (or user officer / no role),
   *   so the normal access rules decide.
   * - 'hidden': roles are picked and the current role is not one of them.
   * - 'granted': the current role is picked, so it can see every proposal in
   *   the status. The User role is never granted this way, so applicants keep
   *   seeing only their own proposals.
   */
  async getWorkflowStatusVisibility(
    agent: UserWithRole | null,
    proposal: Proposal
  ): Promise<'default' | 'hidden' | 'granted'> {
    const currentRole = agent?.currentRole;

    if (
      !currentRole ||
      currentRole.shortCode === Roles.USER_OFFICER ||
      !proposal.workflowStatusId
    ) {
      return 'default';
    }

    const visibleRoleIds =
      await this.workflowDataSource.getWorkflowStatusVisibleRoleIds(
        proposal.workflowStatusId
      );

    if (visibleRoleIds.length === 0) {
      return 'default';
    }

    if (!visibleRoleIds.includes(currentRole.id)) {
      return 'hidden';
    }

    return currentRole.shortCode === Roles.USER ? 'default' : 'granted';
  }

  protected async resolveProposal(
    proposalOrProposalPk: Proposal | number
  ): Promise<Proposal | null> {
    let proposal;

    if (typeof proposalOrProposalPk === 'number') {
      proposal = await this.proposalDataSource.get(proposalOrProposalPk);
    } else {
      proposal = proposalOrProposalPk;
    }

    return proposal;
  }

  async isPrincipalInvestigatorOfProposalPk(
    agentOrUserId: UserJWT | number | null,
    proposalPk: number
  ): Promise<boolean> {
    if (agentOrUserId !== null) {
      const proposal = await this.resolveProposal(proposalPk);

      if (proposal) {
        return this.isPrincipalInvestigatorOfProposal(agentOrUserId, proposal);
      }
    }

    return false;
  }

  isPrincipalInvestigatorOfProposal(
    agentOrUserId: UserJWT | number | null,
    proposal: Proposal | null
  ) {
    if (agentOrUserId !== null && proposal !== null) {
      let userId: number;
      if (typeof agentOrUserId === 'number') {
        userId = agentOrUserId;
      } else {
        userId = agentOrUserId.id;
      }

      if (userId === proposal.proposerId) {
        return true;
      }
    }

    return false;
  }

  async isMemberOfProposal(
    agentOrUserId: UserJWT | number | null,
    proposalOrPk: Proposal | number | null
  ) {
    if (agentOrUserId == null || proposalOrPk == null) {
      return false;
    }

    let proposal: Proposal;
    if (typeof proposalOrPk === 'number') {
      const proposalFromDb = await this.proposalDataSource.get(proposalOrPk);
      if (!proposalFromDb) {
        return false;
      }
      proposal = proposalFromDb;
    } else {
      proposal = proposalOrPk;
    }

    let userId: number;
    if (typeof agentOrUserId === 'number') {
      userId = agentOrUserId;
    } else {
      userId = agentOrUserId.id;
    }

    if (this.isPrincipalInvestigatorOfProposal(userId, proposal)) {
      return true;
    }

    return this.userDataSource
      .getProposalUsers(proposal.primaryKey)
      .then((users) => {
        return users.some((user) => user.id === userId);
      });
  }

  async isReviewerOfProposal(agent: UserWithRole | null, proposalPk: number) {
    if (agent == null || !agent.id || !agent.currentRole) {
      return false;
    }

    const fapsUserIsMemberOf =
      await this.fapDataSource.getUserFapsByRoleAndFapId(
        agent.id,
        agent.currentRole
      );

    const fapIdsUserIsMemberOf = fapsUserIsMemberOf.map((fap) => fap.id);

    return this.reviewDataSource
      .getUserReviews(fapIdsUserIsMemberOf, agent.id)
      .then((reviews) => {
        return reviews.some((review) => review.proposalPk === proposalPk);
      });
  }

  async isMemberOfFapProposal(agent: UserWithRole | null, proposalPk: number) {
    if (agent == null || !agent.id || !agent.currentRole) {
      return false;
    }

    const fapsUserIsMemberOf =
      await this.fapDataSource.getUserFapsByRoleAndFapId(
        agent.id,
        agent.currentRole
      );

    const fapIdsUserIsMemberOf = fapsUserIsMemberOf.map((fap) => fap.id);
    const faps = await this.fapDataSource.getFapsByProposalPk(proposalPk);
    const fapIds = faps.map((fap) => fap.id);

    return fapIds.some((id) => fapIdsUserIsMemberOf.includes(id));
  }

  async isScientistToProposal(agent: UserJWT | null, proposalPk: number) {
    if (agent == null || !agent.id) {
      return false;
    }

    return this.userDataSource
      .checkScientistToProposal(agent.id, proposalPk)
      .then((result) => {
        return result;
      });
  }

  async isInstrumentManagerToProposal(
    agent: UserJWT | null,
    proposalPk: number
  ) {
    if (agent == null || !agent.id) {
      return false;
    }

    return this.userDataSource
      .checkInstrumentManagerToProposal(agent.id, proposalPk)
      .then((result) => {
        return result;
      });
  }

  async isScientistToProposalTechnique(
    agent: UserJWT | null,
    proposalPk: number
  ) {
    if (agent == null || !agent.id) {
      return false;
    }

    return this.userDataSource
      .checkTechniqueScientistToProposal(agent.id, proposalPk)
      .then((result) => {
        return result;
      });
  }

  async isVisitorOfProposal(agent: UserWithRole, proposalPk: number) {
    return this.visitDataSource.isVisitorOfProposal(agent.id, proposalPk);
  }

  async isDataAccessUserOfProposal(agent: UserWithRole, proposalPk: number) {
    return this.dataAccessUsersDataSource.isDataAccessUserOfProposal(
      agent.id,
      proposalPk
    );
  }

  async isChairOrSecretaryOfProposal(
    agent: UserJWT | null,
    proposalPk: number
  ) {
    if (agent == null || !agent.id || !proposalPk) {
      return false;
    }

    return this.fapDataSource.isChairOrSecretaryOfProposal(
      agent.id,
      proposalPk
    );
  }

  async isSecretaryForFapProposal(agent: UserJWT | null, proposalPk: number) {
    if (!agent?.id || !proposalPk) {
      return false;
    }

    return this.fapDataSource.isSecretaryForFapProposal(agent.id, proposalPk);
  }

  async isInternalReviewer(agent: UserWithRole, proposalPk: number) {
    const technicalReviews =
      await this.reviewDataSource.getTechnicalReviews(proposalPk);

    const isInternalReviewerOnSomeTechnicalReview = technicalReviews
      ? (
          await Promise.all(
            technicalReviews.map(
              async (technicalReview) =>
                await this.userAuth.isInternalReviewerOnTechnicalReview(
                  agent,
                  technicalReview.id
                )
            )
          )
        ).some((value) => value)
      : false;

    return isInternalReviewerOnSomeTechnicalReview;
  }

  async hasReadRights(
    agent: UserWithRole | null,
    proposalOrProposalId: Proposal | number
  ): Promise<boolean> {
    if (!agent) {
      return false;
    }

    const proposal = await this.resolveProposal(proposalOrProposalId);

    if (!proposal) {
      return false;
    }

    const workflowStatusVisibility = await this.getWorkflowStatusVisibility(
      agent,
      proposal
    );

    if (workflowStatusVisibility === 'hidden') {
      return false;
    }

    if (workflowStatusVisibility === 'granted') {
      return true;
    }

    const currentRole = agent?.currentRole?.shortCode;

    let hasAccess = false;

    switch (currentRole) {
      case Roles.USER:
        hasAccess =
          (await this.isMemberOfProposal(agent, proposal)) ||
          (await this.isVisitorOfProposal(agent, proposal.primaryKey)) ||
          (await this.isDataAccessUserOfProposal(agent, proposal.primaryKey));
        break;
      case Roles.INSTRUMENT_SCIENTIST:
        hasAccess =
          (await this.isInstrumentManagerToProposal(
            agent,
            proposal.primaryKey
          )) ||
          (await this.isScientistToProposal(agent, proposal.primaryKey)) ||
          (await this.isScientistToProposalTechnique(
            agent,
            proposal.primaryKey
          ));
        break;
      case Roles.INTERNAL_REVIEWER:
        hasAccess = await this.isInternalReviewer(agent, proposal.primaryKey);
        break;
      case Roles.FAP_REVIEWER:
      case Roles.FAP_SECRETARY:
      case Roles.FAP_CHAIR:
        hasAccess = await this.isMemberOfFapProposal(
          agent,
          proposal.primaryKey
        );
        break;
      case Roles.USER_OFFICER:
        hasAccess = true;
        break;
      case Roles.EXPERIMENT_SAFETY_REVIEWER:
        hasAccess = true;
        break;
      case Roles.PROPOSAL_READER:
        const userTags = (
          await this.roleDataSource.getTagsByRoleId(agent!.currentRole!.id)
        ).map((tag) => tag.id);

        if (userTags.length === 0) {
          hasAccess = true;
          break;
        }

        const userInstruments = (
          await this.tagDataSource.getTagInstruments(userTags)
        ).map((instrument) => instrument.id);

        const userCalls = (await this.tagDataSource.getTagCalls(userTags)).map(
          (call) => call.id
        );

        const proposalInstruments =
          await this.instrumentDataSource.getInstrumentsByProposalPk(
            proposal.primaryKey
          );

        hasAccess =
          (proposal.callId && userCalls.includes(proposal.callId)) ||
          proposalInstruments.some((instrument) =>
            userInstruments.includes(instrument.id)
          );
        break;
      default:
        hasAccess = this.userAuth.hasGetAccessByToken(agent);
    }

    return hasAccess;
  }

  private async isProposalEditable(
    proposal: Proposal,
    checkIfInternalEditable: boolean = false
  ): Promise<boolean> {
    const callId = proposal.callId;
    const isCallEnded = await this.callDataSource.isCallEnded(
      callId,
      checkIfInternalEditable
    );
    const proposalStatus =
      await this.statusDataSource.getStatusByWorkflowStatusId(
        proposal.workflowStatusId
      );
    const proposalStatusId = proposalStatus!.id;
    if (
      proposalStatusId === ProposalStatusDefaultShortCodes.EDITABLE_SUBMITTED ||
      (checkIfInternalEditable &&
        proposalStatusId ===
          ProposalStatusDefaultShortCodes.EDITABLE_SUBMITTED_INTERNAL)
    ) {
      return true;
    }

    if (isCallEnded) {
      return false;
    } else {
      return proposalStatusId === ProposalStatusDefaultShortCodes.DRAFT;
    }
  }

  async hasWriteRights(
    agent: UserWithRole | null,
    proposalOrProposalId: Proposal | number
  ): Promise<boolean> {
    if (!agent) {
      return false;
    }

    const proposal = await this.resolveProposal(proposalOrProposalId);

    if (!proposal) {
      return false;
    }

    if (
      this.userAuth.isUserOfficer(agent) ||
      this.userAuth.hasGetAccessByToken(agent)
    ) {
      return true;
    }

    const checkIfInternalEditable = agent.isInternalUser || false;
    const isMemberOfProposal = await this.isMemberOfProposal(agent, proposal);
    const isProposalEditable = await this.isProposalEditable(
      proposal,
      checkIfInternalEditable
    );

    if (isMemberOfProposal && isProposalEditable) {
      return true;
    }

    return false;
  }
}
