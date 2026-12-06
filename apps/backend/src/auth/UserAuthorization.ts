import 'reflect-metadata';

import { ValidUserInfo } from '@user-office-software/openid/lib/model/ValidUserInfo';
import { container } from 'tsyringe';

import { Tokens } from '../config/Tokens';
import { FapDataSource } from '../datasources/FapDataSource';
import { InternalReviewDataSource } from '../datasources/InternalReviewDataSource';
import { ProposalDataSource } from '../datasources/ProposalDataSource';
import { RoleDataSource } from '../datasources/RoleDataSource';
import { UserDataSource } from '../datasources/UserDataSource';
import { VisitDataSource } from '../datasources/VisitDataSource';
import { Institution } from '../models/Institution';
import { Rejection } from '../models/Rejection';
import { Role, Roles } from '../models/Role';
import { AuthJwtPayload, User, UserWithRole } from '../models/User';
import { GetOrCreateInstitutionInput } from '../resolvers/mutations/UpsertUserMutation';
import { AdminDataSource } from './../datasources/AdminDataSource';

export abstract class UserAuthorization {
  protected userDataSource: UserDataSource = container.resolve(
    Tokens.UserDataSource
  );
  protected fapDataSource: FapDataSource = container.resolve(
    Tokens.FapDataSource
  );
  protected proposalDataSource: ProposalDataSource = container.resolve(
    Tokens.ProposalDataSource
  );
  protected internalReviewDataSource: InternalReviewDataSource =
    container.resolve(Tokens.InternalReviewDataSource);
  protected visitDataSource: VisitDataSource = container.resolve(
    Tokens.VisitDataSource
  );

  protected adminDataSource: AdminDataSource = container.resolve(
    Tokens.AdminDataSource
  );

  protected roleDataSource: RoleDataSource = container.resolve(
    Tokens.RoleDataSource
  );

  protected getUniqueId(user: ValidUserInfo) {
    return user.sub;
  }

  isUserOfficer(agent: UserWithRole | null) {
    return agent?.currentRole?.shortCode === Roles.USER_OFFICER;
  }

  isProposalReader(agent: UserWithRole | null) {
    return agent?.currentRole?.shortCode === Roles.PROPOSAL_READER;
  }

  isExperimentSafetyReviewer(agent: UserWithRole | null) {
    return agent?.currentRole?.shortCode === Roles.EXPERIMENT_SAFETY_REVIEWER;
  }

  async isInternalUser(
    userId: number,
    currentRole: Role | null
  ): Promise<boolean> {
    return false;
  }
  isUser(agent: UserWithRole | null) {
    return agent?.currentRole?.shortCode === Roles.USER;
  }

  isApiToken(agent: UserWithRole | null) {
    return agent?.isApiAccessToken ?? false;
  }

  async hasRole(agent: UserWithRole | null, role: string): Promise<boolean> {
    if (!agent) {
      return false;
    }

    return this.userDataSource.getUserRoles(agent.id).then((roles) => {
      return roles.some((roleItem) => roleItem.shortCode === role);
    });
  }

  isInstrumentScientist(agent: UserWithRole | null) {
    return agent?.currentRole?.shortCode === Roles.INSTRUMENT_SCIENTIST;
  }

  async isChairOrSecretaryOfFap(
    agent: UserWithRole | null,
    fapId: number
  ): Promise<boolean> {
    if (!agent || !agent.id || !fapId) {
      return false;
    }

    const hasChairOrSecretaryAsCurrentRole =
      agent.currentRole?.shortCode === Roles.FAP_CHAIR ||
      agent.currentRole?.shortCode === Roles.FAP_SECRETARY;

    return (
      hasChairOrSecretaryAsCurrentRole &&
      this.fapDataSource.isChairOrSecretaryOfFap(agent.id, fapId)
    );
  }

  async isInternalReviewerOnTechnicalReview(
    agent: UserWithRole | null,
    technicalReviewId?: number
  ): Promise<boolean> {
    if (!agent || !agent.id || !technicalReviewId) {
      return false;
    }

    return this.internalReviewDataSource.isInternalReviewerOnTechnicalReview(
      agent.id,
      technicalReviewId
    );
  }

  async isInternalReviewer(agent: UserWithRole | null): Promise<boolean> {
    if (!agent || !agent.id) {
      return false;
    }

    return this.internalReviewDataSource.isInternalReviewer(agent.id);
  }

  hasGetAccessByToken(agent: UserWithRole) {
    return !!agent.accessPermissions?.['ProposalQueries.get'];
  }

  async isMemberOfFap(
    agent: UserWithRole | null,
    fapId?: number
  ): Promise<boolean> {
    if (!agent || !agent.currentRole) {
      return false;
    }

    return this.fapDataSource
      .getUserFapsByRoleAndFapId(agent.id, agent.currentRole, fapId)
      .then((userFaps) => userFaps.length > 0);
  }

  async getReadableUserIds(
    agent: UserWithRole | null
  ): Promise<number[] | null> {
    if (!agent) {
      return [];
    }

    const isUserOfficer = this.isUserOfficer(agent);
    const isInstrumentScientist = this.isInstrumentScientist(agent);
    const isFapMember = await this.isMemberOfFap(agent);
    const isApiAccessToken = this.isApiToken(agent);
    const isInternalReviewer = await this.isInternalReviewer(agent);
    if (
      isUserOfficer ||
      isInstrumentScientist ||
      isFapMember ||
      isApiAccessToken ||
      isInternalReviewer
    ) {
      return null;
    }

    const relatedProposalUsers =
      await this.proposalDataSource.getRelatedUsersOnProposals(agent.id);

    const relatedVisitorUsers =
      await this.visitDataSource.getRelatedUsersOnVisits(agent.id);

    const relatedFapUsers = await this.fapDataSource.getRelatedUsersOnFap(
      agent.id
    );

    const allReviewersOnInternalReview =
      await this.internalReviewDataSource.getAllReviewersOnInternalReview(
        agent.id
      );

    return [
      ...new Set([
        agent.id,
        ...relatedProposalUsers,
        ...relatedVisitorUsers,
        ...relatedFapUsers,
        ...allReviewersOnInternalReview,
      ]),
    ];
  }

  async listReadableUsers(
    agent: UserWithRole | null,
    ids: number[]
  ): Promise<number[]> {
    const readableUserIds = await this.getReadableUserIds(agent);

    if (readableUserIds === null) {
      return ids;
    }

    return ids.filter((id) => readableUserIds.includes(id));
  }

  async canReadUser(agent: UserWithRole | null, id: number): Promise<boolean> {
    const readableUsers = await this.listReadableUsers(agent, [id]);

    return readableUsers.includes(id);
  }

  async getCurrentRoleTags(agent: UserWithRole | null) {
    return agent?.currentRole?.id == null
      ? []
      : this.roleDataSource.getTagsByRoleId(agent.currentRole.id);
  }

  abstract externalTokenLogin(
    token: string,
    redirectUri: string,
    iss: string | null
  ): Promise<User | null>;

  abstract getOrCreateUserInstitution(
    institution: GetOrCreateInstitutionInput
  ): Promise<Institution | null>;

  abstract logout(token: AuthJwtPayload): Promise<string | Rejection>;

  abstract isExternalTokenValid(
    externalToken: string | undefined
  ): Promise<boolean>;

  async canBeAssignedToFap(userId: number): Promise<boolean> {
    const userRoles = await this.userDataSource.getUserRoles(userId);

    const isFapReviewer = userRoles.some(
      (role) => role.shortCode === Roles.FAP_REVIEWER
    );

    return isFapReviewer;
  }
}
