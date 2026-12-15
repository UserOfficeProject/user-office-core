import { logger } from '@user-office-software/duo-logger';
import { inject, injectable } from 'tsyringe';

import { UserAuthorization } from '../auth/UserAuthorization';
import { Tokens } from '../config/Tokens';
import { AdminDataSource } from '../datasources/AdminDataSource';
import { UserDataSource } from '../datasources/UserDataSource';
import { Authorized, AgentTags } from '../decorators';
import BasicUserDetailsLoader from '../loaders/BasicUserDetailsLoader';
import { Roles } from '../models/Role';
import { SettingsId } from '../models/Settings';
import {
  BasicUserDetails,
  UserWithRole,
  AuthJwtPayload,
  UserRole,
  AuthJwtApiTokenPayload,
  User,
} from '../models/User';
import { UsersArgs } from '../resolvers/queries/UsersQuery';
import { verifyToken } from '../utils/jwt';
import { PaginationSortDirection } from '../utils/pagination';

@injectable()
export default class UserQueries {
  constructor(
    @inject(Tokens.UserDataSource)
    public dataSource: UserDataSource,
    @inject(Tokens.UserAuthorization)
    private userAuth: UserAuthorization,
    @inject(Tokens.BasicUserDetailsLoader)
    private basicLoader: BasicUserDetailsLoader,
    @inject(Tokens.AdminDataSource)
    private adminDataSource: AdminDataSource
  ) {}

  async getAgent(id: number) {
    return this.dataSource.getUser(id);
  }

  @Authorized([
    Roles.USER_OFFICER,
    Roles.INSTRUMENT_SCIENTIST,
    Roles.INTERNAL_REVIEWER,
  ])
  async get(agent: UserWithRole | null, id: number) {
    return this.dataSource.getUser(id);
  }

  @Authorized([Roles.USER_OFFICER])
  async getByOidcSub(agent: UserWithRole | null, oidcSub: string) {
    return this.dataSource.getByOIDCSub(oidcSub);
  }

  @Authorized()
  async byRef(agent: UserWithRole | null, id: number): Promise<User | null> {
    return this.dataSource.getUser(id);
  }

  @Authorized()
  async basicByRef(
    agent: UserWithRole | null,
    id: number
  ): Promise<BasicUserDetails | null> {
    return this.dataSource.getBasicUserInfo(id);
  }

  @Authorized()
  async me(agent: UserWithRole | null) {
    return this.dataSource.me((agent as UserWithRole).id);
  }

  @Authorized()
  async getBasic(agent: UserWithRole | null, id: number) {
    const user = await this.basicLoader.batchLoader.load(id);
    const hasPermissions = await this.userAuth.canReadUser(agent, id);
    if (hasPermissions && user) {
      return new BasicUserDetails(
        user.id,
        user.firstname,
        user.lastname,
        user.preferredname,
        user.institution,
        user.institutionId,
        user.created,
        user.email,
        user.country,
        user.userTitle,
        user.oidcSub,
        user.institutionRorId
      );
    } else {
      return null;
    }
  }

  @Authorized()
  async getBasicUserDetailsByEmail(
    agent: UserWithRole | null,
    email: string,
    role?: UserRole
  ) {
    const user = await this.dataSource.getBasicUserDetailsByEmail(
      email,
      role,
      agent?.currentRole?.id
    );
    if (!user) {
      return null;
    }

    return new BasicUserDetails(
      user.id,
      user.firstname,
      user.lastname,
      user.preferredname,
      user.institution,
      user.institutionId,
      user.created,
      user.email,
      user.country,
      user.userTitle,
      user.oidcSub,
      user.institutionRorId
    );
  }

  async checkEmailExist(agent: UserWithRole | null, email: string) {
    return this.dataSource.checkEmailExist(email);
  }

  @Authorized()
  async getAll(agent: UserWithRole | null, args: UsersArgs) {
    const userData = await this.dataSource.getUsers(args);

    const returnableUserIds = await this.userAuth.listReadableUsers(
      agent,
      userData.users.map((u) => u.id)
    );

    const returnableUsers = userData.users.filter((u) =>
      returnableUserIds.includes(u.id)
    );

    return {
      totalCount: userData.totalCount,
      users: returnableUsers,
    };
  }

  @Authorized([Roles.USER, Roles.USER_OFFICER])
  async getPreviousCollaborators(
    agent: UserWithRole | null,
    first?: number,
    offset?: number,
    sortField?: string,
    sortDirection?: PaginationSortDirection,
    searchText?: string,
    userRole?: UserRole,
    subtractUsers?: [number]
  ) {
    if (!agent) {
      return {
        totalCount: 0,
        users: [],
      };
    }

    return this.dataSource.getPreviousCollaborators(
      agent.id,
      first,
      offset,
      sortField,
      sortDirection,
      searchText,
      userRole,
      subtractUsers
    );
  }

  @Authorized([Roles.USER_OFFICER])
  async getRoles(agent: UserWithRole | null) {
    return this.dataSource.getRoles();
  }

  @Authorized([Roles.USER_OFFICER])
  async getRolesByTags(
    agent: UserWithRole | null,
    tagIds?: number[],
    @AgentTags tags?: number[]
  ) {
    if (
      agent?.currentRole?.isRootRole ||
      (tags && tagIds && tagIds.every((t) => tags.includes(t)))
    ) {
      return this.dataSource.getRolesByTags(tagIds);
    }
    logger.logWarn(
      'User does not have permission to fetch requested roles with tags',
      { agent, tagIds }
    );

    return [];
  }

  @Authorized([Roles.USER_OFFICER, Roles.INSTRUMENT_SCIENTIST])
  async getUser(agent: UserWithRole | null, id: number) {
    return this.dataSource.getUser(id);
  }

  @Authorized()
  async getProposers(agent: UserWithRole | null, proposalPk: number) {
    return this.dataSource.getProposalUsers(proposalPk);
  }

  @Authorized()
  async getValidCertificateDate(
    agent: UserWithRole | null,
    userId: number
  ): Promise<Date | null> {
    // The training a visitor needs is set by TRAINING_TYPE_FOR_VISIT. When it
    // is empty no training is required, so there is no certificate to show.
    const trainingType = (
      await this.adminDataSource.getSetting(SettingsId.TRAINING_TYPE_FOR_VISIT)
    )?.settingsValue?.trim();

    if (!trainingType) {
      return null;
    }

    return this.dataSource.getTrainingValidUntil(userId, trainingType);
  }

  async checkToken(token: string): Promise<{
    isValid: boolean;
    payload: AuthJwtPayload | AuthJwtApiTokenPayload | null;
  }> {
    let payload: AuthJwtPayload | AuthJwtApiTokenPayload | null = null;
    let isValid = false;

    try {
      payload = verifyToken<AuthJwtPayload | AuthJwtApiTokenPayload>(token);
      isValid = 'user' in payload || 'accessTokenId' in payload;

      if (!isValid) {
        logger.logWarn('Unknown or malformed token', { token, payload });
      }
    } catch (error) {
      logger.logWarn('The given token is invalid', { token, error });
    }

    return {
      isValid,
      payload: isValid ? payload : null,
    };
  }

  async checkExternalToken(externalToken: string): Promise<boolean> {
    try {
      const valid = await this.userAuth.isExternalTokenValid(externalToken);

      return valid;
    } catch (error) {
      logger.logException('Error checking external token', error, {
        externalToken,
      });

      return false;
    }
  }
}
