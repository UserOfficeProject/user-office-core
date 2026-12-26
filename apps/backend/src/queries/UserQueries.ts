import { logger } from '@user-office-software/duo-logger';
import { inject, injectable } from 'tsyringe';

import { UserAuthorization } from '../auth/UserAuthorization';
import { Tokens } from '../config/Tokens';
import { AdminDataSource } from '../datasources/AdminDataSource';
import { UserDataSource } from '../datasources/UserDataSource';
import { Authorized, AgentTags } from '../decorators';
import BasicUserDetailsLoader from '../loaders/BasicUserDetailsLoader';
import { FeatureId } from '../models/Feature';
import { Roles } from '../models/Role';
import {
  BasicUserDetails,
  UserWithRole,
  AuthJwtPayload,
  UserRole,
  AuthJwtApiTokenPayload,
  User,
} from '../models/User';
import { FindUsersArgs, UsersArgs } from '../resolvers/queries/UsersQuery';
import { verifyToken } from '../utils/jwt';
import { PaginationSortDirection } from '../utils/pagination';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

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

  @Authorized([Roles.USER_OFFICER])
  async getAll(agent: UserWithRole | null, args: UsersArgs) {
    return this.listDirectory(args);
  }

  @Authorized()
  async findAll(agent: UserWithRole | null, args: FindUsersArgs) {
    if (!agent || this.userAuth.isApiToken(agent)) {
      return null;
    }

    const searchText = args.searchText?.trim() || undefined;
    const pagedArgs = { ...args, first: this.toPageSize(args.first) };

    if (this.userAuth.isUserOfficer(agent)) {
      return this.listDirectory(pagedArgs);
    }

    if (this.userAuth.isUser(agent)) {
      return this.findAllForUser(agent, pagedArgs, searchText);
    }

    return this.findAllForOtherRoles(agent, pagedArgs, searchText);
  }

  /** Falls back to the default page size and never exceeds the maximum. */
  private toPageSize(first?: number) {
    if (!first) {
      return DEFAULT_PAGE_SIZE;
    }

    return Math.max(1, Math.min(first, MAX_PAGE_SIZE));
  }

  /**
   * Plain directory listing used by user officers and API tokens: no
   * readability restriction, no email-only mode and no collaborator ranking.
   */
  private listDirectory(args: UsersArgs) {
    const searchText = args.searchText?.trim() || undefined;

    return this.dataSource.getUsers({
      ...args,
      searchText,
      first: this.toPageSize(args.first),
      useUserSearchMode: this.isUserSearchMode(args, searchText),
    });
  }

  /**
   * Search for regular users. Without search text they see only users they
   * are allowed to read. With text they find anyone holding the user role:
   * by exact email when email-only mode is on, otherwise by name (at least
   * three characters) with their previous collaborators ranked first.
   */
  private async findAllForUser(
    agent: UserWithRole,
    args: UsersArgs,
    searchText?: string
  ) {
    if (!searchText) {
      return this.getReadableUsers(agent, args, searchText);
    }

    if (await this.isEmailSearchEnabled()) {
      return this.findUserByEmail(agent, args, searchText, UserRole.USER);
    }

    if (searchText.length < 3) {
      return { totalCount: 0, users: [] };
    }

    const previousCollaborators =
      await this.dataSource.getPreviousCollaborators(agent.id);

    return this.dataSource.getUsers({
      ...args,
      searchText,
      userRole: UserRole.USER,
      useUserSearchMode: true,
      preferredUserIds: previousCollaborators.users
        .map((user) => user.id)
        .filter((id) => id !== agent.id),
    });
  }

  /**
   * Search for roles that are neither user officer nor regular user. Search
   * text switches to an exact email lookup when email-only mode is on;
   * everything else lists the requested role among the users the agent can
   * read.
   */
  private async findAllForOtherRoles(
    agent: UserWithRole,
    args: UsersArgs,
    searchText?: string
  ) {
    if (searchText && (await this.isEmailSearchEnabled())) {
      return this.findUserByEmail(agent, args, searchText, args.userRole);
    }

    return this.getReadableUsers(agent, args, searchText);
  }

  /** User search mode matches names term by term, and applies to the user role only. */
  private isUserSearchMode(args: UsersArgs, searchText?: string) {
    return !!searchText && args.userRole === UserRole.USER;
  }

  /** Whether non-officers may only find users by their full email address. */
  private async isEmailSearchEnabled() {
    const features = await this.adminDataSource.getFeatures();

    return features.some(
      (feature) => feature.id === FeatureId.EMAIL_SEARCH && feature.isEnabled
    );
  }

  /**
   * Exact email lookup. A match must equal the search text ignoring case, not
   * be excluded by subtractUsers and, except for regular users, be readable by
   * the agent. The result holds at most one user, and none on later pages.
   */
  private async findUserByEmail(
    agent: UserWithRole,
    args: UsersArgs,
    email: string,
    role?: UserRole
  ) {
    const user = await this.dataSource.getBasicUserDetailsByEmail(
      email,
      role,
      agent.currentRole?.id
    );
    const matches = !!(
      user &&
      user.email.toLowerCase() === email.toLowerCase() &&
      !args.subtractUsers?.includes(user.id) &&
      (this.userAuth.isUser(agent) ||
        (await this.userAuth.canReadUser(agent, user.id)))
    );

    return {
      totalCount: matches ? 1 : 0,
      users: user && matches && !args.offset ? [user] : [],
    };
  }

  /**
   * Lists users the agent may read. Restricted agents are limited in the query
   * itself, so paging and totalCount only cover readable users.
   */
  private async getReadableUsers(
    agent: UserWithRole,
    args: UsersArgs,
    searchText?: string
  ) {
    const readableUserIds = await this.userAuth.getReadableUserIds(agent);

    return this.dataSource.getUsers({
      ...args,
      searchText,
      useUserSearchMode: this.isUserSearchMode(args, searchText),
      ...(readableUserIds && { includeUsers: readableUserIds }),
    });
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
