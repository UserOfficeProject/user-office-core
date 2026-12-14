import 'reflect-metadata';

import { container } from 'tsyringe';

import FapMutations from './FapMutations';
import {
  anotherDummyFap,
  dummyFap,
  dummyFapProposal,
  dummyFapWithoutCode,
} from '../datasources/mockups/FapDataSource';
import {
  dummyUserOfficerWithRole,
  dummyUserWithRole,
} from '../datasources/mockups/UserDataSource';
import { ProposalPks } from '../models/Proposal';
import { Rejection } from '../models/Rejection';
import { UserRole } from '../models/User';

const FapMutationsInstance = container.resolve(FapMutations);

describe('Test FapMutations', () => {
  test('A user cannot create Fap', async () => {
    const result = (await FapMutationsInstance.create(
      dummyUserWithRole,
      dummyFap
    )) as Rejection;

    return expect(result.reason).toBe('INSUFFICIENT_PERMISSIONS');
  });

  test('A userofficer can create Fap', () => {
    return expect(
      FapMutationsInstance.create(dummyUserOfficerWithRole, anotherDummyFap)
    ).resolves.toStrictEqual(anotherDummyFap);
  });

  test('A userofficer can not create Fap with bad input arguments', () => {
    return expect(
      FapMutationsInstance.create(dummyUserOfficerWithRole, dummyFapWithoutCode)
    ).resolves.toHaveProperty('reason', 'Input validation errors');
  });

  test('A user cannot update Fap', async () => {
    const result = (await FapMutationsInstance.update(
      dummyUserWithRole,
      dummyFap
    )) as Rejection;

    return expect(result.reason).toBe('INSUFFICIENT_PERMISSIONS');
  });

  test('A userofficer can update Fap', () => {
    return expect(
      FapMutationsInstance.update(dummyUserOfficerWithRole, dummyFap)
    ).resolves.toStrictEqual(dummyFap);
  });

  test('A user can not assign Chair to Fap', async () => {
    const result = (await FapMutationsInstance.assignChairOrSecretaryToFap(
      dummyUserWithRole,
      {
        assignChairOrSecretaryToFapInput: {
          fapId: 1,
          roleId: UserRole.FAP_CHAIR,
          userId: 1,
        },
      }
    )) as Rejection;

    return expect(result.reason).toBe('INSUFFICIENT_PERMISSIONS');
  });

  test('Officer can assign Chair to Fap if the user has Fap Reviewer role', async () => {
    const result = await FapMutationsInstance.assignChairOrSecretaryToFap(
      dummyUserOfficerWithRole,
      {
        assignChairOrSecretaryToFapInput: {
          fapId: 1,
          roleId: UserRole.FAP_CHAIR,
          userId: 1001,
        },
      }
    );

    return expect(result).toStrictEqual(dummyFap);
  });

  test('Officer can assign Secretary to Fap if the user has Fap Reviewer role', async () => {
    const result = await FapMutationsInstance.assignChairOrSecretaryToFap(
      dummyUserOfficerWithRole,
      {
        assignChairOrSecretaryToFapInput: {
          fapId: 1,
          roleId: UserRole.FAP_SECRETARY,
          userId: 1001,
        },
      }
    );

    return expect(result).toStrictEqual(dummyFap);
  });

  test('Officer can not assign Chair to Fap if the user has no Fap Reviewer role', async () => {
    const result = await FapMutationsInstance.assignChairOrSecretaryToFap(
      dummyUserOfficerWithRole,
      {
        assignChairOrSecretaryToFapInput: {
          fapId: 1,
          roleId: UserRole.FAP_CHAIR,
          userId: 5,
        },
      }
    );

    return expect((result as Rejection).reason).toBe(
      'Can not assign to Fap, because only users with fap reviewer role can be chair or secretary'
    );
  });

  test('Officer can not assign Secretary to Fap if the user has no Fap Reviewer role', async () => {
    const result = await FapMutationsInstance.assignChairOrSecretaryToFap(
      dummyUserOfficerWithRole,
      {
        assignChairOrSecretaryToFapInput: {
          fapId: 1,
          roleId: UserRole.FAP_SECRETARY,
          userId: 6,
        },
      }
    );

    return expect((result as Rejection).reason).toBe(
      'Can not assign to Fap, because only users with fap reviewer role can be chair or secretary'
    );
  });

  test('A userofficer can not assign other roles using `assignChairOrSecretaryToFap`', async () => {
    const result = (await FapMutationsInstance.assignChairOrSecretaryToFap(
      dummyUserOfficerWithRole,
      {
        assignChairOrSecretaryToFapInput: {
          fapId: 1,
          roleId: UserRole.USER_OFFICER,
          userId: 2,
        },
      }
    )) as Rejection;

    return expect(result.reason).toBe('Input validation errors');
  });

  test('A user can not assign reviewers to Fap', async () => {
    const result = (await FapMutationsInstance.assignReviewersToFap(
      dummyUserWithRole,
      {
        memberIds: [1],
        fapId: 1,
      }
    )) as Rejection;

    return expect(result.reason).toBe('INSUFFICIENT_PERMISSIONS');
  });

  test('A userofficer can assign reviewers to Fap', () => {
    return expect(
      FapMutationsInstance.assignReviewersToFap(dummyUserOfficerWithRole, {
        memberIds: [1],
        fapId: 1,
      })
    ).resolves.toStrictEqual(dummyFap);
  });

  test('A user can not remove member from Fap', async () => {
    const result = (await FapMutationsInstance.removeMemberFromFap(
      dummyUserWithRole,
      {
        memberId: 1,
        fapId: 1,
        roleId: UserRole.FAP_CHAIR,
      }
    )) as Rejection;

    return expect(result.reason).toBe('INSUFFICIENT_PERMISSIONS');
  });

  test('A userofficer can remove member from Fap', () => {
    return expect(
      FapMutationsInstance.removeMemberFromFap(dummyUserOfficerWithRole, {
        memberId: 2,
        fapId: 1,
        roleId: UserRole.FAP_CHAIR,
      })
    ).resolves.toStrictEqual(dummyFap);
  });

  test('A userofficer can assign proposal to Fap', () => {
    return expect(
      FapMutationsInstance.assignProposalsToFaps(dummyUserOfficerWithRole, {
        proposalPks: [1],
        fapInstruments: [{ fapId: 1, instrumentId: 3 }],
      })
    ).resolves.toStrictEqual(new ProposalPks([1]));
  });

  test('Assigning proposals to Faps deletes the orphaned FAP reviews', async () => {
    const fapDataSource = (
      FapMutationsInstance as unknown as { dataSource: unknown }
    ).dataSource as {
      deleteOrphanedFapReviews: (pks: number[]) => Promise<void>;
    };

    const spy = jest.spyOn(fapDataSource, 'deleteOrphanedFapReviews');

    await expect(
      FapMutationsInstance.assignProposalsToFaps(dummyUserOfficerWithRole, {
        proposalPks: [1],
        fapInstruments: [{ fapId: 1, instrumentId: 3 }],
      })
    ).resolves.toStrictEqual(new ProposalPks([1]));

    expect(spy).toHaveBeenCalledWith([1]);
    spy.mockRestore();
  });

  test('A user cannot assign proposals to Faps and no reviews are deleted', async () => {
    const fapDataSource = (
      FapMutationsInstance as unknown as { dataSource: unknown }
    ).dataSource as {
      deleteOrphanedFapReviews: (pks: number[]) => Promise<void>;
    };

    const spy = jest.spyOn(fapDataSource, 'deleteOrphanedFapReviews');

    const result = (await FapMutationsInstance.assignProposalsToFaps(
      dummyUserWithRole,
      {
        proposalPks: [1],
        fapInstruments: [{ fapId: 1, instrumentId: 3 }],
      }
    )) as Rejection;

    expect(result.reason).toBe('INSUFFICIENT_PERMISSIONS');
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  test('A user can not remove proposal from Fap', async () => {
    const result = (await FapMutationsInstance.removeProposalsFromFaps(
      dummyUserWithRole,
      {
        proposalPks: [1],
        fapIds: [1],
      }
    )) as Rejection;

    return expect(result.reason).toBe('INSUFFICIENT_PERMISSIONS');
  });

  test('A userofficer can remove proposal from Fap', () => {
    return expect(
      FapMutationsInstance.removeProposalsFromFaps(dummyUserOfficerWithRole, {
        proposalPks: [1],
        fapIds: [1],
      })
    ).resolves.toStrictEqual([dummyFapProposal]);
  });

  test('Removing proposals from Faps deletes the orphaned FAP reviews', async () => {
    const fapDataSource = (
      FapMutationsInstance as unknown as { dataSource: unknown }
    ).dataSource as {
      deleteOrphanedFapReviews: (pks: number[]) => Promise<void>;
    };

    const spy = jest.spyOn(fapDataSource, 'deleteOrphanedFapReviews');

    await expect(
      FapMutationsInstance.removeProposalsFromFaps(dummyUserOfficerWithRole, {
        proposalPks: [1],
        fapIds: [1],
      })
    ).resolves.toStrictEqual([dummyFapProposal]);

    expect(spy).toHaveBeenCalledWith([1]);
    spy.mockRestore();
  });

  test('An userofficer can remove the FAP of a single instrument only', async () => {
    const fapDataSource = (
      FapMutationsInstance as unknown as { dataSource: unknown }
    ).dataSource as {
      deleteOrphanedFapReviews: (pks: number[]) => Promise<void>;
      removeProposalsFromFapsByInstrument: (
        proposalPk: number,
        instrumentIds: number[]
      ) => Promise<unknown[]>;
    };

    const removeSpy = jest.spyOn(
      fapDataSource,
      'removeProposalsFromFapsByInstrument'
    );
    const spy = jest.spyOn(fapDataSource, 'deleteOrphanedFapReviews');

    await expect(
      FapMutationsInstance.removeProposalsFromFapsInternal(
        dummyUserOfficerWithRole,
        {
          proposalPks: [1],
          fapIds: [],
          instrumentIds: [1],
        }
      )
    ).resolves.toStrictEqual([dummyFapProposal]);

    // NOTE: Only the instrument that was set to no FAP is removed, the other
    // instruments of the proposal keep their FAP.
    expect(removeSpy).toHaveBeenCalledWith(1, [1]);
    expect(spy).toHaveBeenCalledWith([1]);

    removeSpy.mockRestore();
    spy.mockRestore();
  });

  test('Clearing an instrument without a FAP keeps the reviews', async () => {
    const fapDataSource = (
      FapMutationsInstance as unknown as { dataSource: unknown }
    ).dataSource as {
      deleteOrphanedFapReviews: (pks: number[]) => Promise<void>;
    };

    const spy = jest.spyOn(fapDataSource, 'deleteOrphanedFapReviews');

    await expect(
      FapMutationsInstance.removeProposalsFromFapsInternal(
        dummyUserOfficerWithRole,
        {
          proposalPks: [1],
          fapIds: [],
          instrumentIds: [99],
        }
      )
    ).resolves.toStrictEqual([]);

    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  test('Removing proposals from Faps without FAP or instrument is rejected', async () => {
    const result = (await FapMutationsInstance.removeProposalsFromFapsInternal(
      dummyUserOfficerWithRole,
      {
        proposalPks: [1],
        fapIds: [],
      }
    )) as Rejection;

    return expect(result.reason).toBe(
      'Proposals already removed from facility access panels'
    );
  });

  test('A user can not assign Fap members to proposals', async () => {
    const result = (await FapMutationsInstance.assignFapReviewersToProposals(
      dummyUserWithRole,
      {
        assignments: [{ proposalPk: 1, memberId: 1 }],
        fapId: 1,
      }
    )) as Rejection;

    return expect(result.reason).toBe('INSUFFICIENT_PERMISSIONS');
  });

  test('A user officer can assign Fap members to proposals', () => {
    return expect(
      FapMutationsInstance.assignFapReviewersToProposals(
        dummyUserOfficerWithRole,
        {
          assignments: [{ proposalPk: 1, memberId: 1 }],
          fapId: 1,
        }
      )
    ).resolves.toStrictEqual(dummyFap);
  });
});
