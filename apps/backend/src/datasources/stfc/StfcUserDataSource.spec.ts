import { StfcUserDataSource } from './StfcUserDataSource';
import { Roles, createRole } from '../../models/Role';
import { basicDummyUser, dummyUser } from '../mockups/UserDataSource';
import RoleDataSource from '../postgres/RoleDataSource';
import PostgresUserDataSource from '../postgres/UserDataSource';

jest.mock('../postgres/UserDataSource.ts');
jest.mock('../../utils/Cache');
jest.mock('./UOWSClient.ts', () => {
  return {
    createUOWSClient: jest.fn().mockReturnValue({
      basicPersonDetails: {
        getBasicPersonDetails: jest
          .fn()
          .mockImplementation((fedid, surname, email, usernumber) => {
            if (email == 'valid') {
              return Promise.resolve([
                {
                  userNumber: '12345',
                  country: 'fake',
                  deptName: 'fake',
                  displayName: 'fake',
                  email: 'valid',
                  establishmentId: 'fake',
                  familyName: 'fake',
                  firstNameKnownAs: 'fake',
                  fullName: 'fake',
                  givenName: 'fake',
                  initials: 'fake',
                  orgName: 'fake',
                  orgId: 'fake',
                  title: 'fake',
                  workPhone: 'fake',
                },
              ]);
            }
            if (usernumber == 1) {
              return Promise.resolve([
                {
                  userNumber: '1',
                  country: 'fake',
                  deptName: 'fake',
                  displayName: 'fake',
                  email: 'valid',
                  establishmentId: 'fake',
                  familyName: 'fake',
                  firstNameKnownAs: 'fake',
                  fullName: 'fake',
                  givenName: 'fake',
                  initials: 'fake',
                  orgName: 'fake',
                  orgId: 'fake',
                  title: 'fake',
                  workPhone: 'fake',
                },
              ]);
            } else {
              return Promise.resolve([]);
            }
          }),
        getSearchableBasicPersonDetails: jest
          .fn()
          .mockImplementation((surname, email, usernumber) => {
            if (email == 'valid') {
              return Promise.resolve([
                {
                  userNumber: '12345',
                  country: 'fake',
                  deptName: 'fake',
                  displayName: 'fake',
                  email: 'valid',
                  establishmentId: 'fake',
                  familyName: 'fake',
                  firstNameKnownAs: 'fake',
                  fullName: 'fake',
                  givenName: 'fake',
                  initials: 'fake',
                  orgName: 'fake',
                  orgId: 'fake',
                  title: 'fake',
                  workPhone: 'fake',
                },
              ]);
            }
            if (usernumber == 1) {
              return Promise.resolve([
                {
                  userNumber: '1',
                  country: 'fake',
                  deptName: 'fake',
                  displayName: 'fake',
                  email: 'userNumCheck',
                  establishmentId: 'fake',
                  familyName: 'fake',
                  firstNameKnownAs: 'fake',
                  fullName: 'fake',
                  givenName: 'fake',
                  initials: 'fake',
                  orgName: 'fake',
                  orgId: 'fake',
                  title: 'fake',
                  workPhone: 'fake',
                },
              ]);
            } else {
              return Promise.resolve([]);
            }
          }),
      },
      role: {
        getRolesForUser: jest.fn().mockResolvedValue([
          {
            name: 'ISIS Instrument Scientist',
          },
          {
            name: 'ISIS Administrator',
          },
          {
            name: 'Developer',
          },
          {
            name: 'Admin',
          },
          {
            name: 'ISIS Instrument Scientist',
          },
          {
            name: 'User Officer',
          },
          {
            name: 'User Officer',
          },
          {
            name: 'User',
          },
        ]),
      },
    }),
  };
});

describe('Role tests', () => {
  const dummyUserNumber = 12345;

  beforeAll(() => {
    const mockGetRoles = jest.spyOn(StfcUserDataSource.prototype, 'getRoles');
    mockGetRoles.mockImplementation(() =>
      Promise.resolve([
        createRole(1, Roles.USER, 'User', '', { note: '' }, true),
        createRole(2, Roles.USER_OFFICER, 'User Officer', '', {}, true),
        createRole(
          3,
          Roles.INSTRUMENT_SCIENTIST,
          'Instrument Scientist',
          '',
          {},
          true
        ),
      ])
    );

    const mockGetUserRoles = jest.spyOn(
      PostgresUserDataSource.prototype,
      'getUserRoles'
    );
    mockGetUserRoles.mockImplementation(() => Promise.resolve([]));

    const mockGetTagsByRoleId = jest.spyOn(
      RoleDataSource.prototype,
      'getTagsByRoleId'
    );
    mockGetTagsByRoleId.mockImplementation(() => Promise.resolve([]));

    const mockEnsureDummyUserExists = jest.spyOn(
      StfcUserDataSource.prototype,
      'ensureDummyUserExists'
    );

    mockEnsureDummyUserExists.mockImplementation((userId: number) => {
      const user = dummyUser;
      user.id = userId;

      return Promise.resolve(user);
    });
  });

  test('When getting roles for a user, the User role is the first role in the list', async () => {
    const userdataSource = new StfcUserDataSource();
    const roles = await userdataSource.getUserRoles(dummyUserNumber);

    return expect(roles[0]).toEqual(
      expect.objectContaining({
        shortCode: Roles.USER,
        title: 'User',
        description: '',
        isRootRole: true,
        tags: [],
      })
    );
  });

  test('When getting roles for a user, STFC roles are translated into UO system roles', async () => {
    const userdataSource = new StfcUserDataSource();

    return expect(
      userdataSource.getUserRoles(dummyUserNumber)
    ).resolves.toEqual(
      expect.arrayContaining([
        {
          ...createRole(1, Roles.USER, 'User', '', { note: '' }, true),
          tags: [],
        },
        {
          ...createRole(2, Roles.USER_OFFICER, 'User Officer', '', {}, true),
          tags: [],
        },
        {
          ...createRole(
            3,
            Roles.INSTRUMENT_SCIENTIST,
            'Instrument Scientist',
            '',
            {},
            true
          ),
          tags: [],
        },
      ])
    );
  });

  test('When getting roles for a user, no roles are granted if role definitions do not exist', async () => {
    const userdataSource = new StfcUserDataSource();
    const mockGetRoles = jest.spyOn(userdataSource, 'getRoles');
    mockGetRoles.mockImplementation(() => Promise.resolve([]));

    const roles = await userdataSource.getUserRoles(dummyUserNumber);

    return expect(roles).toHaveLength(0);
  });
});

describe('Email search tests', () => {
  const userdataSource = new StfcUserDataSource();

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mockedClient = require('./UOWSClient').createUOWSClient();

  const mockGetSearchableBasicPersonDetailsFromEmail = jest.spyOn(
    mockedClient.basicPersonDetails,
    'getSearchableBasicPersonDetails'
  );

  const mockGetBasicPersonDetailsFromEmail = jest.spyOn(
    mockedClient.basicPersonDetails,
    'getBasicPersonDetails'
  );

  const mockEnsureDummyUserExists = jest.spyOn(
    userdataSource,
    'ensureDummyUserExists'
  );

  beforeEach(() => {
    mockGetSearchableBasicPersonDetailsFromEmail.mockClear();
    mockGetBasicPersonDetailsFromEmail.mockClear();
    mockEnsureDummyUserExists.mockClear();
  });

  test('When getting basic user details, the basic user is created and returned', async () => {
    const result = await userdataSource.getBasicUserDetailsByEmail('valid');

    expect(mockGetBasicPersonDetailsFromEmail).toHaveBeenCalledTimes(0);
    expect(mockGetSearchableBasicPersonDetailsFromEmail).toHaveBeenCalledTimes(
      1
    );
    expect(mockEnsureDummyUserExists).toHaveBeenCalledTimes(1);

    expect(result).toHaveProperty('id', 12345);
  });

  test('When getting non-basic user details, the non-basic user is created and returned', async () => {
    const result = await userdataSource.getByEmail('valid');

    expect(mockGetBasicPersonDetailsFromEmail).toHaveBeenCalledTimes(1);
    expect(mockGetSearchableBasicPersonDetailsFromEmail).toHaveBeenCalledTimes(
      0
    );
    expect(mockEnsureDummyUserExists).toHaveBeenCalledTimes(1);

    expect(result).toHaveProperty('id', 12345);
  });

  test('When a user is not found by the UOWS, a dummy user is not created', async () => {
    const result = await userdataSource.getByEmail('invalid');

    expect(mockEnsureDummyUserExists).toHaveBeenCalledTimes(0);

    expect(result).toBeNull();
  });
});

describe('Searchable user tests', () => {
  const userDataSource = new StfcUserDataSource();

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mockedClient = require('./UOWSClient').createUOWSClient();

  const mockGetSearchableBasicPeople = jest.spyOn(
    mockedClient.basicPersonDetails,
    'getSearchableBasicPersonDetails'
  );

  beforeEach(() => {
    mockGetSearchableBasicPeople.mockClear();
  });

  test('When checking whether a searchable user is searchable, the check returns true', async () => {
    const searchableUser = 1;

    const result = await userDataSource.isSearchableUser(searchableUser);

    expect(mockGetSearchableBasicPeople).toHaveBeenCalledTimes(1);
    expect(mockGetSearchableBasicPeople).toHaveBeenCalledWith(
      undefined,
      undefined,
      [String(searchableUser)]
    );
    expect(result).toBe(true);
  });

  test('When checking whether a non-searchable user is searchable, the check returns false', async () => {
    const nonSearchableUser = 2;

    const result = await userDataSource.isSearchableUser(nonSearchableUser);

    expect(mockGetSearchableBasicPeople).toHaveBeenCalledTimes(1);
    expect(mockGetSearchableBasicPeople).toHaveBeenCalledWith(
      undefined,
      undefined,
      [String(nonSearchableUser)]
    );
    expect(result).toBe(false);
  });
});

describe('Collaborator search', () => {
  test('returns only matching users already present in the app', async () => {
    const userDataSource = new StfcUserDataSource();
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const client = require('./UOWSClient').createUOWSClient();
    const search = jest
      .spyOn(client.basicPersonDetails, 'getBasicPersonDetails')
      .mockResolvedValue([
        { userNumber: '1', givenName: 'Alex', familyName: 'Smith' },
        { userNumber: '2', givenName: 'Alex', familyName: 'Jones' },
      ]);
    const postgres = jest.mocked(PostgresUserDataSource).mock.instances[0];
    const getUsers = jest.mocked(postgres.getUsers);
    getUsers.mockResolvedValue({
      totalCount: 1,
      users: [{ ...basicDummyUser, id: 1 }],
    });

    const result = await userDataSource.getUsers({
      searchText: 'Alex',
      useUserSearchMode: true,
      first: 20,
    });

    expect(getUsers).toHaveBeenCalledWith({
      includeUsers: [1, 2],
      subtractUsers: undefined,
    });
    expect(result.users.map((user) => user.id)).toEqual([1]);
    expect(result.totalCount).toBe(1);
    search.mockRestore();
    getUsers.mockReset();
  });

  test('matches name combinations and prioritizes previous collaborators', async () => {
    const userDataSource = new StfcUserDataSource();
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const client = require('./UOWSClient').createUOWSClient();
    const search = jest
      .spyOn(client.basicPersonDetails, 'getBasicPersonDetails')
      .mockImplementation((_fedId: unknown, surnames: unknown) =>
        Promise.resolve(
          (surnames as string[]).includes('Smith')
            ? [
                {
                  userNumber: '1',
                  givenName: 'Alexander',
                  familyName: 'Smith',
                  firstNameKnownAs: 'Ally',
                },
                { userNumber: '2', givenName: 'Alex', familyName: 'Smith' },
              ]
            : []
        )
      );
    const postgres = jest.mocked(PostgresUserDataSource).mock.instances[0];
    const getUsers = jest.mocked(postgres.getUsers);
    getUsers.mockResolvedValue({
      totalCount: 2,
      users: [
        { ...basicDummyUser, id: 1 },
        { ...basicDummyUser, id: 2 },
      ],
    });

    const result = await userDataSource.getUsers({
      searchText: 'Alex Smith',
      useUserSearchMode: true,
      preferredUserIds: [1],
      first: 1,
    });
    expect(result.users.map((user) => user.id)).toEqual([1]);
    expect(result.totalCount).toBe(2);

    const preferredNameResult = await userDataSource.getUsers({
      searchText: 'Smith Ally',
      useUserSearchMode: true,
    });
    expect(preferredNameResult.users.map((user) => user.id)).toEqual([1]);

    search.mockRestore();
    getUsers.mockReset();
  });
});

describe('Paging and readable-user restriction', () => {
  test('pages a plain search and keeps only the readable users', async () => {
    const userDataSource = new StfcUserDataSource();
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const client = require('./UOWSClient').createUOWSClient();
    const search = jest
      .spyOn(client.basicPersonDetails, 'getBasicPersonDetails')
      .mockResolvedValue([
        { userNumber: '1', givenName: 'Alex', familyName: 'Smith' },
        { userNumber: '2', givenName: 'Alex', familyName: 'Jones' },
        { userNumber: '3', givenName: 'Alex', familyName: 'Brown' },
        { userNumber: '4', givenName: 'Alex', familyName: 'Green' },
      ]);

    const result = await userDataSource.getUsers({
      searchText: 'Alex',
      includeUsers: [1, 2, 3],
      first: 1,
      offset: 1,
    });

    expect(result.users.map((user) => user.id)).toEqual([2]);
    expect(result.totalCount).toBe(3);
    search.mockRestore();
  });

  test('reports the database total and passes includeUsers when listing without search text', async () => {
    const userDataSource = new StfcUserDataSource();
    const postgres = jest.mocked(PostgresUserDataSource).mock.instances[0];
    const getUsers = jest.mocked(postgres.getUsers);
    getUsers.mockResolvedValue({ totalCount: 57, users: [] });

    const result = await userDataSource.getUsers({
      includeUsers: [1, 2],
      first: 20,
      offset: 20,
    });

    expect(getUsers).toHaveBeenCalledWith(
      expect.objectContaining({ includeUsers: [1, 2], first: 20, offset: 20 })
    );
    expect(result.totalCount).toBe(57);
    getUsers.mockReset();
  });
});
