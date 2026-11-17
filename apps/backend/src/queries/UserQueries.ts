import { logger } from '@user-office-software/duo-logger';
import { inject, injectable } from 'tsyringe';

import { UserAuthorization } from '../auth/UserAuthorization';
import { Tokens } from '../config/Tokens';
import { AdminDataSource } from '../datasources/AdminDataSource';
import { UserDataSource } from '../datasources/UserDataSource';
import { Authorized } from '../decorators';
import BasicUserDetailsLoader from '../loaders/BasicUserDetailsLoader';
import { FeatureId } from '../models/Feature';
import { Roles } from '../models/Role';
import {
  BasicUserDetails,
  UserWithRole,
  AuthJwtPayload,
  UserRole,
  AuthJwtApiTokenPayload,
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
  async byRef(agent: UserWithRole | null, id: number) {
    return this.dataSource.getUser(id);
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
        user.oidcSub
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
      user.oidcSub
    );
  }

  async checkEmailExist(agent: UserWithRole | null, email: string) {
    return this.dataSource.checkEmailExist(email);
  }

  @Authorized()
  async getAll(agent: UserWithRole | null, args: UsersArgs) {
    if (this.userAuth.isApiToken(agent)) {
      return null;
    }

    if (agent && this.userAuth.isUser(agent) && args.searchText?.trim()) {
      const searchText = args.searchText.trim();
      const features = await this.adminDataSource.getFeatures();
      if (searchText.length < 3) {
        return { totalCount: 0, users: [] };
      }

      if (
        features.find((feature) => feature.id === FeatureId.EMAIL_SEARCH)
          ?.isEnabled
      ) {
        const user = await this.dataSource.getBasicUserDetailsByEmail(
          searchText,
          UserRole.USER,
          agent?.currentRole?.id
        );
        const matches =
          user &&
          user.email.toLowerCase() === searchText.toLowerCase() &&
          !args.subtractUsers?.includes(user.id);

        return {
          totalCount: matches ? 1 : 0,
          users: matches && !args.offset ? [user] : [],
        };
      }

      const previousCollaborators =
        await this.dataSource.getPreviousCollaborators(agent.id);

      return this.dataSource.getUsers({
        ...args,
        searchText,
        userRole: UserRole.USER,
        first: Math.max(1, Math.min(args.first || 20, 20)),
        collaboratorSearch: true,
        preferredUserIds: previousCollaborators.users
          .map((user) => user.id)
          .filter((id) => id !== agent.id),
      });
    }

    const collaboratorSearch =
      !!args.searchText && args.userRole === UserRole.USER;
    const previousCollaborators =
      collaboratorSearch && agent
        ? await this.dataSource.getPreviousCollaborators(agent.id)
        : null;
    const userData = await this.dataSource.getUsers({
      ...args,
      collaboratorSearch,
      preferredUserIds: previousCollaborators?.users
        .map((user) => user.id)
        .filter((id) => id !== agent?.id),
    });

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

  @Authorized([Roles.USER_OFFICER, Roles.INSTRUMENT_SCIENTIST])
  async getUser(agent: UserWithRole | null, id: number) {
    return this.dataSource.getUser(id);
  }

  @Authorized()
  async getProposers(agent: UserWithRole | null, proposalPk: number) {
    return this.dataSource.getProposalUsers(proposalPk);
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
