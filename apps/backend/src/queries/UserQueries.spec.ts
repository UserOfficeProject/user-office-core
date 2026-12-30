jest.mock('../utils/jwt', () => ({
  verifyToken: jest.fn(),
}));

jest.mock('@user-office-software/duo-logger', () => ({
  logger: {
    logWarn: jest.fn(),
  },
}));

import { logger } from '@user-office-software/duo-logger';
import { container } from 'tsyringe';

import UserQueries from './UserQueries';
import { UserAuthorization } from '../auth/UserAuthorization';
import { Tokens } from '../config/Tokens';
import { AdminDataSource } from '../datasources/AdminDataSource';
import {
  basicDummyUser,
  basicDummyUserNotOnProposal,
  dummyInstrumentScientist,
  dummyUserOfficerWithDerivedRole,
  dummyProposalMemberWithRole,
  dummySecondVisitorWithRole,
  dummyThirdVisitorWithRole,
  dummyUser,
  dummyUserNotOnProposalWithRole,
  dummyUserOfficer,
  dummyUserOfficerWithRole,
  dummyUserWithRole,
  dummyVisitorWithRole,
  dummyVisitTeamLeadWithRole,
  roles,
  tags,
} from '../datasources/mockups/UserDataSource';
import { VisitDataSourceMock } from '../datasources/mockups/VisitDataSource';
import { FeatureId } from '../models/Feature';
import {
  AuthJwtApiTokenPayload,
  AuthJwtPayload,
  UserJWT,
  UserRole,
} from '../models/User';
import { resolveBasicUserDetailsReference } from '../resolvers/types/BasicUserDetails';
import { resolveUserReference } from '../resolvers/types/User';
import { verifyToken } from '../utils/jwt';

const userQueries = container.resolve(UserQueries);

describe('UserQueries', () => {
  test('A user officer fetch can fetch any user account', () => {
    return expect(
      userQueries.get(dummyUserOfficerWithRole, dummyUser.id)
    ).resolves.toBe(dummyUser);
  });

  test('A user is allowed to fetch its own account', () => {
    return expect(userQueries.me(dummyUserWithRole)).resolves.toBe(dummyUser);
  });

  test('A user is not allowed to fetch other peoples account', () => {
    return expect(
      userQueries.get(dummyUserWithRole, dummyUserOfficer.id)
    ).resolves.toBe(null);
  });

  test('A user officer is allowed to fetch all accounts', () => {
    return expect(
      userQueries.getAll(dummyUserOfficerWithRole, { searchText: '' })
    ).resolves.toStrictEqual({
      totalCount: 2,
      users: [basicDummyUser, basicDummyUserNotOnProposal],
    });
  });

  test('A user is allowed to find all relevant accounts', () => {
    return expect(
      userQueries.findAll(dummyUserWithRole, { searchText: '' })
    ).resolves.toStrictEqual({
      totalCount: 2,
      users: [basicDummyUser, basicDummyUserNotOnProposal],
    });
  });

  test('A user that is not logged in is not allowed to fetch all accounts', () => {
    return expect(userQueries.getAll(null, { searchText: '' })).resolves.toBe(
      null
    );
  });

  describe('user search', () => {
    const adminDataSource = container.resolve<AdminDataSource>(
      Tokens.AdminDataSource
    );
    const userAuth = container.resolve<UserAuthorization>(
      Tokens.UserAuthorization
    );
    const tokenAgent = {
      ...dummyUserWithRole,
      isApiAccessToken: true,
      accessPermissions: { 'UserQueries.getAll': true },
    };
    const datasourceResult = {
      totalCount: 7,
      users: [basicDummyUser, basicDummyUserNotOnProposal],
    };
    const pageSizes = [
      [undefined, 20],
      [0, 20],
      [5, 5],
      [100, 100],
      [500, 100],
      [-3, 1],
    ] as const;

    const setEmailSearch = (isEnabled: boolean) =>
      jest
        .spyOn(adminDataSource, 'getFeatures')
        .mockResolvedValue([
          { id: FeatureId.EMAIL_SEARCH, isEnabled, description: '' },
        ]);
    let getUsers: jest.SpyInstance;
    let getByEmail: jest.SpyInstance;
    let getPreviousCollaborators: jest.SpyInstance;
    let getReadableUserIds: jest.SpyInstance;
    let canReadUser: jest.SpyInstance;

    beforeEach(() => {
      setEmailSearch(false);
      getUsers = jest
        .spyOn(userQueries.dataSource, 'getUsers')
        .mockResolvedValue(datasourceResult);
      getByEmail = jest
        .spyOn(userQueries.dataSource, 'getBasicUserDetailsByEmail')
        .mockResolvedValue(basicDummyUserNotOnProposal);
      getPreviousCollaborators = jest
        .spyOn(userQueries.dataSource, 'getPreviousCollaborators')
        .mockResolvedValue({
          totalCount: 3,
          users: [
            { ...basicDummyUser, id: dummyUserWithRole.id },
            { ...basicDummyUser, id: dummyUserOfficerWithRole.id },
            { ...basicDummyUserNotOnProposal, id: 123 },
          ],
        });
      getReadableUserIds = jest
        .spyOn(userAuth, 'getReadableUserIds')
        .mockResolvedValue(null);
      canReadUser = jest.spyOn(userAuth, 'canReadUser');
    });

    afterEach(() => jest.restoreAllMocks());

    describe('getAll', () => {
      describe('user officer', () => {
        test('lists users without collaborator lookup or readability checks', async () => {
          await expect(
            userQueries.getAll(dummyUserOfficerWithRole, {
              offset: 10,
              sortField: 'firstname',
            })
          ).resolves.toBe(datasourceResult);

          expect(getUsers).toHaveBeenCalledWith({
            offset: 10,
            sortField: 'firstname',
            first: 20,
            searchText: undefined,
            useUserSearchMode: false,
          });
          expect(getPreviousCollaborators).not.toHaveBeenCalled();
          expect(getReadableUserIds).not.toHaveBeenCalled();
        });

        test('trims the search text and enables user search mode for the user role', async () => {
          await userQueries.getAll(dummyUserOfficerWithRole, {
            searchText: '  Ben Smith  ',
            userRole: UserRole.USER,
          });

          expect(getUsers).toHaveBeenCalledWith({
            searchText: 'Ben Smith',
            userRole: UserRole.USER,
            first: 20,
            useUserSearchMode: true,
          });
          expect(getPreviousCollaborators).not.toHaveBeenCalled();
        });

        test.each([undefined, UserRole.USER_OFFICER, UserRole.FAP_CHAIR])(
          'does not enable user search mode for role %s',
          async (userRole) => {
            await userQueries.getAll(dummyUserOfficerWithRole, {
              searchText: 'Ben',
              userRole,
            });

            expect(getUsers).toHaveBeenCalledWith(
              expect.objectContaining({
                searchText: 'Ben',
                useUserSearchMode: false,
              })
            );
          }
        );

        test.each(['', '   '])(
          'treats blank search text %j as no search',
          async (searchText) => {
            await userQueries.getAll(dummyUserOfficerWithRole, {
              searchText,
              userRole: UserRole.USER,
            });

            expect(getUsers).toHaveBeenCalledWith({
              searchText: undefined,
              userRole: UserRole.USER,
              first: 20,
              useUserSearchMode: false,
            });
          }
        );

        test('searches by name even when email-only mode is on', async () => {
          setEmailSearch(true);

          await userQueries.getAll(dummyUserOfficerWithRole, {
            searchText: 'Ben',
          });

          expect(getByEmail).not.toHaveBeenCalled();
          expect(getUsers).toHaveBeenCalledTimes(1);
        });

        test.each(pageSizes)('page size %s becomes %s', async (first, size) => {
          await userQueries.getAll(dummyUserOfficerWithRole, { first });

          expect(getUsers).toHaveBeenCalledWith(
            expect.objectContaining({ first: size })
          );
        });
      });

      describe('API token', () => {
        test('lists users with the same rules as a user officer', async () => {
          await expect(
            userQueries.getAll(tokenAgent, {
              searchText: '  Ben  ',
              userRole: UserRole.USER,
              first: 500,
              offset: 10,
            })
          ).resolves.toBe(datasourceResult);

          expect(getUsers).toHaveBeenCalledWith({
            searchText: 'Ben',
            userRole: UserRole.USER,
            first: 100,
            offset: 10,
            useUserSearchMode: true,
          });
          expect(getPreviousCollaborators).not.toHaveBeenCalled();
          expect(getReadableUserIds).not.toHaveBeenCalled();
        });

        test('defaults to a page of 20', async () => {
          await userQueries.getAll(tokenAgent, {});

          expect(getUsers).toHaveBeenCalledWith(
            expect.objectContaining({ first: 20 })
          );
        });

        test('ignores email-only mode', async () => {
          setEmailSearch(true);

          await userQueries.getAll(tokenAgent, { searchText: 'Ben' });

          expect(getByEmail).not.toHaveBeenCalled();
          expect(getUsers).toHaveBeenCalledTimes(1);
        });

        test.each([
          ['no matching permission', { 'UserQueries.get': true }],
          ['only the findAll permission', { 'UserQueries.findAll': true }],
        ])('is rejected with %s', async (_label, accessPermissions) => {
          await expect(
            userQueries.getAll(
              { ...tokenAgent, accessPermissions },
              { searchText: 'Ben' }
            )
          ).resolves.toBeNull();

          expect(getUsers).not.toHaveBeenCalled();
        });
      });

      test.each([
        ['a regular user', dummyUserWithRole],
        ['an instrument scientist', dummyInstrumentScientist],
        [null, null],
      ])('returns null for %s', async (_label, agent) => {
        await expect(
          userQueries.getAll(agent, { searchText: 'Ben' })
        ).resolves.toBeNull();

        expect(getUsers).not.toHaveBeenCalled();
      });
    });

    describe('findAll', () => {
      test.each([
        ['without an agent', null],
        [
          'for an API token with the findAll permission',
          {
            ...tokenAgent,
            accessPermissions: { 'UserQueries.findAll': true },
          },
        ],
      ])('returns null %s', async (_label, agent) => {
        await expect(
          userQueries.findAll(agent, { searchText: 'Ben' })
        ).resolves.toBeNull();

        expect(getUsers).not.toHaveBeenCalled();
        expect(getByEmail).not.toHaveBeenCalled();
        expect(getPreviousCollaborators).not.toHaveBeenCalled();
      });

      describe('user officer', () => {
        test('gets the plain directory listing, whatever the email search setting', async () => {
          setEmailSearch(true);

          await expect(
            userQueries.findAll(dummyUserOfficerWithRole, {
              searchText: ' Ben ',
              userRole: UserRole.USER,
            })
          ).resolves.toBe(datasourceResult);

          expect(getUsers).toHaveBeenCalledWith({
            searchText: 'Ben',
            userRole: UserRole.USER,
            first: 20,
            useUserSearchMode: true,
          });
          expect(getByEmail).not.toHaveBeenCalled();
          expect(getPreviousCollaborators).not.toHaveBeenCalled();
          expect(getReadableUserIds).not.toHaveBeenCalled();
        });
      });

      describe('regular user with email-only mode on', () => {
        beforeEach(() => setEmailSearch(true));

        test('looks up the trimmed text as a user-role email regardless of the requested role', async () => {
          await userQueries.findAll(dummyUserWithRole, {
            searchText: `  ${basicDummyUserNotOnProposal.email}  `,
            userRole: UserRole.USER_OFFICER,
          });

          expect(getByEmail).toHaveBeenCalledWith(
            basicDummyUserNotOnProposal.email,
            UserRole.USER,
            dummyUserWithRole.currentRole?.id
          );
          expect(getUsers).not.toHaveBeenCalled();
          expect(canReadUser).not.toHaveBeenCalled();
        });

        test('matches the email ignoring case', async () => {
          await expect(
            userQueries.findAll(dummyUserWithRole, {
              searchText: basicDummyUserNotOnProposal.email.toUpperCase(),
            })
          ).resolves.toEqual({
            totalCount: 1,
            users: [basicDummyUserNotOnProposal],
          });
        });

        test('returns nothing when the found email differs from the search text', async () => {
          await expect(
            userQueries.findAll(dummyUserWithRole, {
              searchText: 'someone.else@example.com',
            })
          ).resolves.toEqual({ totalCount: 0, users: [] });
        });

        test('returns nothing when no user has that email', async () => {
          getByEmail.mockResolvedValue(null);

          await expect(
            userQueries.findAll(dummyUserWithRole, { searchText: 'a@b.com' })
          ).resolves.toEqual({ totalCount: 0, users: [] });
        });

        test('excludes users listed in subtractUsers', async () => {
          await expect(
            userQueries.findAll(dummyUserWithRole, {
              searchText: basicDummyUserNotOnProposal.email,
              subtractUsers: [basicDummyUserNotOnProposal.id],
            })
          ).resolves.toEqual({ totalCount: 0, users: [] });
        });

        test('counts the match but returns no users on a later page', async () => {
          await expect(
            userQueries.findAll(dummyUserWithRole, {
              searchText: basicDummyUserNotOnProposal.email,
              offset: 1,
            })
          ).resolves.toEqual({ totalCount: 1, users: [] });
        });

        test('does not search names', async () => {
          await expect(
            userQueries.findAll(dummyUserWithRole, { searchText: 'Ben' })
          ).resolves.toEqual({ totalCount: 0, users: [] });

          expect(getUsers).not.toHaveBeenCalled();
        });
      });

      describe('regular user name search', () => {
        test('does not look anything up for fewer than three characters', async () => {
          await expect(
            userQueries.findAll(dummyUserWithRole, { searchText: ' Be ' })
          ).resolves.toEqual({ totalCount: 0, users: [] });

          expect(getUsers).not.toHaveBeenCalled();
          expect(getPreviousCollaborators).not.toHaveBeenCalled();
        });

        test('searches from three characters without readability filtering', async () => {
          await expect(
            userQueries.findAll(dummyUserWithRole, { searchText: 'Ben' })
          ).resolves.toBe(datasourceResult);

          expect(getReadableUserIds).not.toHaveBeenCalled();
        });

        test.each(pageSizes)('page size %s becomes %s', async (first, size) => {
          await userQueries.findAll(dummyUserWithRole, {
            searchText: 'Ben',
            first,
          });

          expect(getUsers).toHaveBeenCalledWith(
            expect.objectContaining({ first: size })
          );
        });

        test('keeps the other arguments, forces the user role and ranks previous collaborators first', async () => {
          await userQueries.findAll(dummyUserWithRole, {
            searchText: '  Ben  ',
            offset: 40,
            subtractUsers: [9],
            userRole: UserRole.FAP_CHAIR,
          });

          expect(getPreviousCollaborators).toHaveBeenCalledWith(
            dummyUserWithRole.id
          );
          expect(getUsers).toHaveBeenCalledWith({
            searchText: 'Ben',
            offset: 40,
            subtractUsers: [9],
            first: 20,
            userRole: UserRole.USER,
            useUserSearchMode: true,
            preferredUserIds: [dummyUserOfficerWithRole.id, 123],
          });
        });
      });

      describe('regular user without search text', () => {
        test.each(['', '   ', undefined])(
          'lists only readable users for search text %j',
          async (searchText) => {
            getReadableUserIds.mockResolvedValue([2, 3]);

            await expect(
              userQueries.findAll(dummyUserWithRole, {
                searchText,
                userRole: UserRole.USER,
                offset: 20,
              })
            ).resolves.toBe(datasourceResult);

            expect(getUsers).toHaveBeenCalledWith({
              searchText: undefined,
              userRole: UserRole.USER,
              offset: 20,
              first: 20,
              useUserSearchMode: false,
              includeUsers: [2, 3],
            });
            expect(getPreviousCollaborators).not.toHaveBeenCalled();
          }
        );

        test('can see nobody when nothing is readable', async () => {
          getReadableUserIds.mockResolvedValue([]);

          await userQueries.findAll(dummyUserWithRole, {});

          expect(getUsers).toHaveBeenCalledWith(
            expect.objectContaining({ includeUsers: [] })
          );
        });
      });

      describe('other roles with email-only mode on', () => {
        beforeEach(() => setEmailSearch(true));

        test('an instrument scientist looks up the trimmed email with the requested role', async () => {
          await expect(
            userQueries.findAll(dummyInstrumentScientist, {
              searchText: `  ${basicDummyUserNotOnProposal.email}  `,
              userRole: UserRole.FAP_CHAIR,
            })
          ).resolves.toEqual({
            totalCount: 1,
            users: [basicDummyUserNotOnProposal],
          });

          expect(getByEmail).toHaveBeenCalledWith(
            basicDummyUserNotOnProposal.email,
            UserRole.FAP_CHAIR,
            dummyInstrumentScientist.currentRole?.id
          );
          expect(getUsers).not.toHaveBeenCalled();
        });

        test('looks up any role when none is requested', async () => {
          await userQueries.findAll(dummyInstrumentScientist, {
            searchText: basicDummyUserNotOnProposal.email,
          });

          expect(getByEmail).toHaveBeenCalledWith(
            basicDummyUserNotOnProposal.email,
            undefined,
            dummyInstrumentScientist.currentRole?.id
          );
        });

        test('hides a match the agent cannot read', async () => {
          canReadUser.mockResolvedValue(false);

          await expect(
            userQueries.findAll(dummyInstrumentScientist, {
              searchText: basicDummyUserNotOnProposal.email,
            })
          ).resolves.toEqual({ totalCount: 0, users: [] });
          expect(canReadUser).toHaveBeenCalledWith(
            dummyInstrumentScientist,
            basicDummyUserNotOnProposal.id
          );
        });

        test('returns a readable match', async () => {
          canReadUser.mockResolvedValue(true);

          await expect(
            userQueries.findAll(dummyInstrumentScientist, {
              searchText: basicDummyUserNotOnProposal.email,
            })
          ).resolves.toEqual({
            totalCount: 1,
            users: [basicDummyUserNotOnProposal],
          });
        });

        test('lists by role when there is no search text', async () => {
          await userQueries.findAll(dummyInstrumentScientist, {
            searchText: '  ',
            userRole: UserRole.FAP_REVIEWER,
          });

          expect(getByEmail).not.toHaveBeenCalled();
          expect(getUsers).toHaveBeenCalledWith({
            searchText: undefined,
            userRole: UserRole.FAP_REVIEWER,
            first: 20,
            useUserSearchMode: false,
          });
        });
      });

      describe('other roles with email-only mode off', () => {
        test('search by name with the requested role and no collaborator ranking', async () => {
          await userQueries.findAll(dummyInstrumentScientist, {
            searchText: ' Ben ',
            userRole: UserRole.USER,
            offset: 20,
          });

          expect(getByEmail).not.toHaveBeenCalled();
          expect(getPreviousCollaborators).not.toHaveBeenCalled();
          expect(getUsers).toHaveBeenCalledWith({
            searchText: 'Ben',
            userRole: UserRole.USER,
            offset: 20,
            first: 20,
            useUserSearchMode: true,
          });
        });

        test.each(pageSizes)('page size %s becomes %s', async (first, size) => {
          await userQueries.findAll(dummyInstrumentScientist, { first });

          expect(getUsers).toHaveBeenCalledWith(
            expect.objectContaining({ first: size })
          );
        });

        test('restricts the query to readable users so paging stays accurate', async () => {
          getReadableUserIds.mockResolvedValue([5, 6]);

          await userQueries.findAll(dummyInstrumentScientist, {
            userRole: UserRole.FAP_REVIEWER,
          });

          expect(getUsers).toHaveBeenCalledWith(
            expect.objectContaining({ includeUsers: [5, 6] })
          );
        });

        test('does not restrict the query when every user is readable', async () => {
          await userQueries.findAll(dummyInstrumentScientist, {});

          expect(getUsers.mock.calls[0][0]).not.toHaveProperty('includeUsers');
        });
      });
    });
  });

  describe('institution metadata', () => {
    const user = {
      ...basicDummyUser,
      institutionRorId: 'https://ror.org/01wv9cn34',
      country: 'Sweden',
      institutionCountry: 'Sweden',
    };

    afterEach(() => {
      jest.restoreAllMocks();
    });

    test('Preserves metadata when fetching basic user details', async () => {
      jest
        .spyOn(userQueries.dataSource, 'getBasicUsersInfo')
        .mockResolvedValue([user]);

      await expect(
        userQueries.getBasic(dummyUserWithRole, user.id)
      ).resolves.toMatchObject(user);
    });

    test('Preserves metadata when fetching basic user details by email', async () => {
      jest
        .spyOn(userQueries.dataSource, 'getBasicUserDetailsByEmail')
        .mockResolvedValue(user);

      await expect(
        userQueries.getBasicUserDetailsByEmail(dummyUserWithRole, user.email)
      ).resolves.toMatchObject(user);
    });

    test('Resolves basic-user federation references with institution metadata', async () => {
      jest
        .spyOn(userQueries.dataSource, 'getBasicUserInfo')
        .mockResolvedValue(user);

      await expect(
        resolveBasicUserDetailsReference(
          { id: user.id },
          { user: dummyUserWithRole, queries: { user: userQueries } }
        )
      ).resolves.toEqual(user);
    });

    test('Preserves the full user object for User federation references', async () => {
      jest
        .spyOn(userQueries.dataSource, 'getUser')
        .mockResolvedValue(dummyUser);

      await expect(
        resolveUserReference(
          { id: dummyUser.id },
          { user: dummyUserWithRole, queries: { user: userQueries } }
        )
      ).resolves.toBe(dummyUser);
    });

    test.each([resolveUserReference, resolveBasicUserDetailsReference])(
      'Rejects unauthenticated federation lookups through %p',
      async (resolveReference) => {
        const getUser = jest.spyOn(userQueries.dataSource, 'getUser');
        const getBasicUserInfo = jest.spyOn(
          userQueries.dataSource,
          'getBasicUserInfo'
        );

        await expect(
          resolveReference(
            { id: user.id },
            { user: null, queries: { user: userQueries } }
          )
        ).resolves.toBeNull();
        expect(getUser).not.toHaveBeenCalled();
        expect(getBasicUserInfo).not.toHaveBeenCalled();
      }
    );

    test.each([resolveUserReference, resolveBasicUserDetailsReference])(
      'Returns null for missing users through %p',
      async (resolveReference) => {
        jest.spyOn(userQueries.dataSource, 'getUser').mockResolvedValue(null);
        jest
          .spyOn(userQueries.dataSource, 'getBasicUserInfo')
          .mockResolvedValue(null);

        await expect(
          resolveReference(
            { id: user.id },
            { user: dummyUserWithRole, queries: { user: userQueries } }
          )
        ).resolves.toBeNull();
      }
    );
  });

  test('A user is not allowed to fetch roles', () => {
    return expect(userQueries.getRoles(dummyUserWithRole)).resolves.toBe(null);
  });

  test('A base user officer is allowed to fetch all roles', () => {
    return expect(
      userQueries.getRolesByTags(dummyUserOfficerWithRole)
    ).resolves.toBe(roles);
  });

  test('A derived user officer is not allowed to fetch all roles', () => {
    return expect(
      userQueries.getRolesByTags(dummyUserOfficerWithDerivedRole)
    ).resolves.toStrictEqual([]);
  });

  test('A derived user officer is allowed to fetch roles with the same tag', () => {
    return expect(
      userQueries.getRolesByTags(dummyUserOfficerWithDerivedRole, [tags[0].id])
    ).resolves.toStrictEqual([roles[1]]);
  });

  test('A derived user officer is not allowed to fetch roles with a different tag', () => {
    return expect(
      userQueries.getRolesByTags(dummyUserOfficerWithDerivedRole, [tags[1].id])
    ).resolves.toStrictEqual([]);
  });

  /*
   * Visit 5 sits on proposal 1. Its team lead and visitors are not members of
   * that proposal, so the only thing that can grant a proposal member sight of
   * them is the visit itself.
   */
  describe('getBasic for the people on a visit', () => {
    const visitDataSource = container.resolve<VisitDataSourceMock>(
      Tokens.VisitDataSource
    );

    beforeEach(() => {
      visitDataSource.init();
    });

    test('A member of the proposal can read the basic details of the visit team lead', async () => {
      const teamLead = await userQueries.getBasic(
        dummyProposalMemberWithRole,
        dummyVisitTeamLeadWithRole.id
      );

      expect(teamLead).toHaveProperty('id', dummyVisitTeamLeadWithRole.id);
    });

    test.each([
      ['the first visitor', dummyVisitorWithRole.id],
      ['the second visitor', dummySecondVisitorWithRole.id],
      ['the third visitor', dummyThirdVisitorWithRole.id],
    ])(
      'A member of the proposal can read the basic details of %s',
      async (_label, visitorId) => {
        const visitor = await userQueries.getBasic(
          dummyProposalMemberWithRole,
          visitorId
        );

        expect(visitor).toHaveProperty('id', visitorId);
      }
    );

    test('A user who is on neither the proposal nor the visit can not read the team lead', async () => {
      const teamLead = await userQueries.getBasic(
        dummyUserNotOnProposalWithRole,
        dummyVisitTeamLeadWithRole.id
      );

      expect(teamLead).toBeNull();
    });
  });

  describe('checkToken', () => {
    beforeEach(() => {
      jest.clearAllMocks();
    });

    const validPayload: AuthJwtPayload | AuthJwtApiTokenPayload = {
      user: { email: 'testUser' } as UserJWT,
      accessTokenId: 'testToken',
    };

    const invalidPayload = {
      invalidKey: 'invalidValue',
    };

    it('should returns valid response if token is valid', async () => {
      (verifyToken as jest.Mock).mockReturnValueOnce(validPayload);

      const result = await userQueries.checkToken('validToken');

      expect(result).toEqual({
        isValid: true,
        payload: validPayload,
      });
    });

    it('should return invalid response if token is invalid', async () => {
      (verifyToken as jest.Mock).mockImplementationOnce(() => {
        throw new Error('Invalid token');
      });

      const result = await userQueries.checkToken('invalidToken');

      expect(result).toEqual({
        isValid: false,
        payload: null,
      });

      expect(logger.logWarn).toHaveBeenCalledWith(
        'The given token is invalid',
        { error: Error('Invalid token'), token: 'invalidToken' }
      );
    });

    it('should return invalid response if token payload is malformed', async () => {
      (verifyToken as jest.Mock).mockReturnValueOnce(invalidPayload);

      const result = await userQueries.checkToken('malformedToken');

      expect(result).toEqual({
        isValid: false,
        payload: null,
      });

      expect(logger.logWarn).toHaveBeenCalledWith(
        'Unknown or malformed token',
        { token: 'malformedToken', payload: invalidPayload }
      );
    });
  });
});
