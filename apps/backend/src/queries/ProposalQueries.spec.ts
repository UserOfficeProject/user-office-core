import 'reflect-metadata';
import { container } from 'tsyringe';

import ProposalQueries from './ProposalQueries';
import { Tokens } from '../config/Tokens';
import {
  dummyProposal,
  ProposalDataSourceMock,
} from '../datasources/mockups/ProposalDataSource';
import {
  dummyProposalInternalCommentOne,
  dummyProposalInternalCommentTwo,
} from '../datasources/mockups/ProposalInternalCommentsDataSource';
import {
  dummyInstrumentScientist,
  dummyProposalReaderWithAdminAccess,
  dummyProposalReaderWithLogAccess,
  dummyUserNotOnProposalWithRole,
  dummyUserOfficerWithRole,
  dummyUserWithRole,
} from '../datasources/mockups/UserDataSource';
import { WorkflowDataSource } from '../datasources/WorkflowDataSource';
import { Proposal } from '../models/Proposal';
import { omit } from '../utils/helperFunctions';

const proposalQueries = container.resolve(ProposalQueries);

beforeEach(() => {
  container.resolve<ProposalDataSourceMock>(Tokens.ProposalDataSource).init();
});

test('A user on the proposal can get a proposal it belongs to', () => {
  return expect(
    proposalQueries.get(dummyUserWithRole, 1)
  ).resolves.toStrictEqual(
    dummyProposal.notified
      ? omit(dummyProposal, 'commentForManagement')
      : omit(dummyProposal, 'commentForManagement', 'commentForUser')
  );
});

test('A user not on the proposal cannot get a proposal', () => {
  return expect(
    proposalQueries.get(
      dummyUserNotOnProposalWithRole,
      dummyProposal.primaryKey
    )
  ).resolves.toBe(null);
});

test('A userofficer can get any proposal', () => {
  return expect(proposalQueries.get(dummyUserOfficerWithRole, 1)).resolves.toBe(
    dummyProposal
  );
});

test('A userofficer can get all proposal', async () => {
  return expect(
    (await proposalQueries.getAll(dummyUserOfficerWithRole)).totalCount
  ).toBeGreaterThan(0);
});

test('A user cannot query all proposals', () => {
  return expect(proposalQueries.getAll(dummyUserWithRole)).resolves.toBe(null);
});

test('User on proposal should get the proposal', async () => {
  return expect(
    proposalQueries.getProposalById(dummyUserWithRole, 'shortCode')
  ).resolves.toBeInstanceOf(Proposal);
});

test('User not on proposal should not get the proposal', async () => {
  return expect(
    proposalQueries.getProposalById(dummyUserNotOnProposalWithRole, 'shortCode')
  ).resolves.not.toBeInstanceOf(Proposal);
});

test('User officer should get the proposal', async () => {
  return expect(
    proposalQueries.getProposalById(dummyUserOfficerWithRole, 'shortCode')
  ).resolves.toBeInstanceOf(Proposal);
});

test('A user officer can get proposal scientist comment', () => {
  return expect(
    proposalQueries.getProposalScientistComment(
      dummyInstrumentScientist,
      dummyProposalInternalCommentTwo.commentId
    )
  ).resolves.toBe(dummyProposalInternalCommentTwo);
});

test('A scientist can get proposal scientist comment', () => {
  return expect(
    proposalQueries.getProposalScientistComment(
      dummyInstrumentScientist,
      dummyProposalInternalCommentOne.commentId
    )
  ).resolves.toBe(dummyProposalInternalCommentOne);
});

test('A proposal reader with hasAdminAccess should get commentForManagement', async () => {
  const proposal = await proposalQueries.get(
    dummyProposalReaderWithAdminAccess,
    1
  );

  expect(proposal).not.toBeNull();
  expect(proposal).toHaveProperty('commentForManagement');
});

test('A proposal reader without hasAdminAccess should not get commentForManagement', async () => {
  const proposal = await proposalQueries.get(
    dummyProposalReaderWithLogAccess,
    1
  );

  expect(proposal).not.toBeNull();
  expect(proposal).not.toHaveProperty('commentForManagement');
});

test('Whitespace does not stop user-officer role viewing proposal', () => {
  const proposalDataSourceMock = container.resolve<ProposalDataSourceMock>(
    Tokens.ProposalDataSource
  );

  const spy = jest
    .spyOn(proposalDataSourceMock, 'getProposalsFromView')
    .mockResolvedValue({ totalCount: 0, proposalViews: [] });

  return expect(
    proposalQueries.getAllView(
      dummyUserOfficerWithRole,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      ' shortCode '
    )
  )
    .resolves.toEqual({ totalCount: 0, proposalViews: [] })

    .then(() => {
      expect(spy).toHaveBeenCalledWith(
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        'shortCode',
        undefined,
        undefined,
        undefined
      );
    });
});

describe('Workflow status role visibility', () => {
  const mockVisibleRoleIds = (roleIds: number[]) =>
    jest
      .spyOn(
        container.resolve<WorkflowDataSource>(Tokens.WorkflowDataSource),
        'getWorkflowStatusVisibleRoleIds'
      )
      .mockResolvedValue(roleIds);

  // An instrument scientist who is not assigned to the proposal in any way
  const unassignedInstrumentScientist = {
    ...dummyUserNotOnProposalWithRole,
    currentRole: dummyInstrumentScientist.currentRole,
  };

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('A user on the proposal cannot get it when its workflow status is hidden from the role', async () => {
    const visibilitySpy = mockVisibleRoleIds([999]);

    await expect(proposalQueries.get(dummyUserWithRole, 1)).resolves.toBe(null);
    expect(visibilitySpy).toHaveBeenCalledWith(dummyProposal.workflowStatusId);
  });

  test('An unassigned instrument scientist cannot get a proposal by default', async () => {
    mockVisibleRoleIds([]);

    await expect(
      proposalQueries.get(unassignedInstrumentScientist, 1)
    ).resolves.toBe(null);
  });

  test('A role picked on the workflow status can get every proposal in it', async () => {
    mockVisibleRoleIds([unassignedInstrumentScientist.currentRole!.id]);

    await expect(
      proposalQueries.get(unassignedInstrumentScientist, 1)
    ).resolves.toBeTruthy();
  });

  test('Picking the User role does not let users see proposals they are not on', async () => {
    mockVisibleRoleIds([dummyUserNotOnProposalWithRole.currentRole!.id]);

    await expect(
      proposalQueries.get(dummyUserNotOnProposalWithRole, 1)
    ).resolves.toBe(null);
  });

  test('A user officer can get a proposal whose workflow status is hidden from other roles', async () => {
    const visibilitySpy = mockVisibleRoleIds([999]);

    await expect(
      proposalQueries.get(dummyUserOfficerWithRole, 1)
    ).resolves.toBe(dummyProposal);
    expect(visibilitySpy).not.toHaveBeenCalled();
  });

  test('Proposal lists are limited by role for non user officers only', async () => {
    const getProposalsSpy = jest.spyOn(
      container.resolve<ProposalDataSourceMock>(Tokens.ProposalDataSource),
      'getProposals'
    );

    await proposalQueries.getAll(dummyInstrumentScientist);
    expect(getProposalsSpy).toHaveBeenLastCalledWith(
      undefined,
      undefined,
      undefined,
      undefined,
      dummyInstrumentScientist.currentRole?.id
    );

    await proposalQueries.getAll(dummyUserOfficerWithRole);
    expect(getProposalsSpy).toHaveBeenLastCalledWith(
      undefined,
      undefined,
      undefined,
      undefined,
      undefined
    );
  });
});
