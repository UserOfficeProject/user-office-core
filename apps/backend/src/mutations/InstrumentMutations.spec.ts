import 'reflect-metadata';
import { container } from 'tsyringe';

import InstrumentMutations from './InstrumentMutations';
import { Tokens } from '../config/Tokens';
import {
  dummyFap,
  dummyFapProposal,
  FapDataSourceMock,
} from '../datasources/mockups/FapDataSource';
import {
  dummyInstrument,
  dummyInstrumentHasProposals,
  InstrumentDataSourceMock,
} from '../datasources/mockups/InstrumentDataSource';
import { ProposalDataSourceMock } from '../datasources/mockups/ProposalDataSource';
import { StatusDataSourceMock } from '../datasources/mockups/StatusDataSource';
import { TechniqueDataSourceMock } from '../datasources/mockups/TechniqueDataSource';
import {
  dummyInstrumentScientist,
  dummyFapSecretaryWithRole,
  dummyUserOfficerWithRole,
  dummyUserWithRole,
} from '../datasources/mockups/UserDataSource';
import { WorkflowType } from '../models/Workflow';

let proposalDataSource: ProposalDataSourceMock;
let techniqueDataSource: TechniqueDataSourceMock;
let statusDataSource: StatusDataSourceMock;
let fapDataSource: FapDataSourceMock;
let instrumentDataSource: InstrumentDataSourceMock;

const instrumentMutations = container.resolve(InstrumentMutations);

beforeEach(() => {
  techniqueDataSource = container.resolve<TechniqueDataSourceMock>(
    Tokens.TechniqueDataSource
  );
  proposalDataSource = container.resolve<ProposalDataSourceMock>(
    Tokens.ProposalDataSource
  );
  statusDataSource = container.resolve<StatusDataSourceMock>(
    Tokens.StatusDataSource
  );
  fapDataSource = container.resolve<FapDataSourceMock>(Tokens.FapDataSource);
  instrumentDataSource = container.resolve<InstrumentDataSourceMock>(
    Tokens.InstrumentDataSource
  );
});

describe('Test Instrument Mutations', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('A user can not create an instrument', () => {
    return expect(
      instrumentMutations.create(dummyUserWithRole, {
        name: 'Test Instrument',
        shortCode: '2020-06-15',
        description: 'Test instrument description',
        managerUserId: 1,
      })
    ).resolves.toHaveProperty('reason', 'INSUFFICIENT_PERMISSIONS');
  });

  test('A not logged in user can not create an instrument', () => {
    return expect(
      instrumentMutations.create(null, {
        name: 'Test Instrument',
        shortCode: '2020-06-15',
        description: 'Test instrument description',
        managerUserId: 1,
      })
    ).resolves.toHaveProperty('reason', 'NOT_LOGGED_IN');
  });

  test('A logged in user officer can create an instrument', () => {
    const instrumentToCreate = {
      name: 'Test Instrument',
      shortCode: '2020-06-15',
      description: 'Test instrument description',
      managerUserId: 1,
      selectable: true,
      multipleTechReviewsEnabled: false,
    };

    return expect(
      instrumentMutations.create(dummyUserOfficerWithRole, instrumentToCreate)
    ).resolves.toStrictEqual({ id: 1, ...instrumentToCreate });
  });

  test('A logged in user officer can update instrument', () => {
    const instrumentToUpdate = {
      id: 1,
      name: 'Test Instrument 1',
      shortCode: '2020-06-15',
      description: 'Test instrument description 1',
      managerUserId: 1,
      updateTechReview: true,
      selectable: true,
      multipleTechReviewsEnabled: false,
    };

    return expect(
      instrumentMutations.update(dummyUserOfficerWithRole, instrumentToUpdate)
    ).resolves.toStrictEqual({ ...instrumentToUpdate });
  });

  test('A logged in user officer can delete instrument', () => {
    return expect(
      instrumentMutations.delete(dummyUserOfficerWithRole, {
        id: 1,
      })
    ).resolves.toBe(dummyInstrument);
  });

  test('A logged in user officer can assign proposal/s to instrument', async () => {
    return expect(
      instrumentMutations.assignProposalsToInstruments(
        dummyUserOfficerWithRole,
        {
          proposalPks: [1, 2],
          instrumentIds: [1],
        }
      )
    ).resolves.toEqual({
      instrumentHasProposalIds: [1, 2],
      proposalPks: [1, 2],
      instrumentIds: [1],
      submitted: false,
    });
  });

  test('A logged in user officer can assign proposal/s to multiple instruments', async () => {
    return expect(
      instrumentMutations.assignProposalsToInstruments(
        dummyUserOfficerWithRole,
        {
          proposalPks: [1, 2],
          instrumentIds: [1, 2],
        }
      )
    ).resolves.toEqual({
      instrumentHasProposalIds: [1, 2, 3, 4],
      proposalPks: [1, 2],
      instrumentIds: [1, 2],
      submitted: false,
    });
  });

  test('A logged in user officer can remove assigned proposal from instrument', () => {
    return expect(
      instrumentMutations.removeProposalsFromInstrument(
        dummyUserOfficerWithRole,
        {
          proposalPks: [1],
        }
      )
    ).resolves.toBe(true);
  });

  test('Removing proposals from an instrument deletes the orphaned FAP reviews', async () => {
    const fapDataSource = (
      instrumentMutations as unknown as { fapDataSource: unknown }
    ).fapDataSource as {
      deleteOrphanedFapReviews: (pks: number[]) => Promise<void>;
    };

    const spy = jest.spyOn(fapDataSource, 'deleteOrphanedFapReviews');

    await expect(
      instrumentMutations.removeProposalsFromInstrument(
        dummyUserOfficerWithRole,
        {
          proposalPks: [1],
        }
      )
    ).resolves.toBe(true);

    expect(spy).toHaveBeenCalledWith([1]);
    spy.mockRestore();
  });

  test('Assigning other instruments deletes the orphaned FAP reviews', async () => {
    const fapDataSource = (
      instrumentMutations as unknown as { fapDataSource: unknown }
    ).fapDataSource as {
      deleteOrphanedFapReviews: (pks: number[]) => Promise<void>;
    };

    const spy = jest.spyOn(fapDataSource, 'deleteOrphanedFapReviews');

    // NOTE: The proposals are on instrument 3 which is replaced here, so the FAP
    // assignments of instrument 3 are cascaded away with it.
    await expect(
      instrumentMutations.assignProposalsToInstruments(
        dummyUserOfficerWithRole,
        {
          proposalPks: [1, 2],
          instrumentIds: [1],
        }
      )
    ).resolves.toEqual({
      instrumentHasProposalIds: [1, 2],
      proposalPks: [1, 2],
      instrumentIds: [1],
      submitted: false,
    });

    expect(spy).toHaveBeenCalledWith([1, 2]);
    spy.mockRestore();
  });

  test('Assigning instruments without replacing anything keeps the FAP reviews', async () => {
    const fapDataSource = (
      instrumentMutations as unknown as { fapDataSource: unknown }
    ).fapDataSource as {
      deleteOrphanedFapReviews: (pks: number[]) => Promise<void>;
    };

    const spy = jest.spyOn(fapDataSource, 'deleteOrphanedFapReviews');

    // NOTE: Instrument 3 is the one the proposals are already on, so nothing is
    // removed and no review may be deleted.
    await instrumentMutations.assignProposalsToInstruments(
      dummyUserOfficerWithRole,
      {
        proposalPks: [1],
        instrumentIds: [3],
      }
    );

    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
  test('A logged in user officer can assign scientist/s to instrument', () => {
    return expect(
      instrumentMutations.assignScientistsToInstrument(
        dummyUserOfficerWithRole,
        {
          scientistIds: [1, 2],
          instrumentId: 1,
        }
      )
    ).resolves.toBe(true);
  });

  test('A logged in user officer can remove assigned scientist from instrument', () => {
    return expect(
      instrumentMutations.removeScientistFromInstrument(
        dummyUserOfficerWithRole,
        {
          scientistId: 1,
          instrumentId: 1,
        }
      )
    ).resolves.toBe(true);
  });

  test('A logged in user officer can not set availability time on instrument to negative value', () => {
    return expect(
      instrumentMutations.setAvailabilityTimeOnInstrument(
        dummyUserOfficerWithRole,
        {
          callId: 1,
          instrumentId: 1,
          availabilityTime: -1,
        }
      )
    ).resolves.toHaveProperty('reason', 'Input validation errors');
  });

  test('A logged in user officer can set availability time on instrument attached to a call', () => {
    return expect(
      instrumentMutations.setAvailabilityTimeOnInstrument(
        dummyUserOfficerWithRole,
        {
          callId: 1,
          instrumentId: 1,
          availabilityTime: 10,
        }
      )
    ).resolves.toBe(true);
  });

  test('A FAP secretary can set availability time when assigned to an enabled FAP for the call', async () => {
    jest.spyOn(fapDataSource, 'getFapsByCallId').mockResolvedValue([
      {
        ...dummyFap,
        editInstrumentAvailabilityTime: true,
        fapSecretariesUserIds: [dummyFapSecretaryWithRole.id],
      },
    ]);
    jest
      .spyOn(fapDataSource, 'getFapProposalsByInstrument')
      .mockResolvedValue([dummyFapProposal]);
    const setAvailabilityTimeSpy = jest.spyOn(
      instrumentDataSource,
      'setAvailabilityTimeOnInstrument'
    );

    await expect(
      instrumentMutations.setAvailabilityTimeOnInstrument(
        dummyFapSecretaryWithRole,
        {
          callId: 1,
          instrumentId: 1,
          availabilityTime: 10,
        }
      )
    ).resolves.toBe(true);

    expect(setAvailabilityTimeSpy).toHaveBeenCalledWith(1, 1, 10);
  });

  test('A FAP secretary cannot set availability time when the FAP setting is disabled', async () => {
    jest.spyOn(fapDataSource, 'getFapsByCallId').mockResolvedValue([dummyFap]);
    jest
      .spyOn(fapDataSource, 'getFapProposalsByInstrument')
      .mockResolvedValue([dummyFapProposal]);
    const setAvailabilityTimeSpy = jest.spyOn(
      instrumentDataSource,
      'setAvailabilityTimeOnInstrument'
    );

    await expect(
      instrumentMutations.setAvailabilityTimeOnInstrument(
        dummyFapSecretaryWithRole,
        {
          callId: 1,
          instrumentId: 1,
          availabilityTime: 10,
        }
      )
    ).resolves.toHaveProperty(
      'reason',
      'Setting instrument availability time is not permitted'
    );

    expect(setAvailabilityTimeSpy).not.toHaveBeenCalled();
  });

  test('A FAP secretary cannot set availability time when not assigned to the enabled FAP', async () => {
    jest.spyOn(fapDataSource, 'getFapsByCallId').mockResolvedValue([
      {
        ...dummyFap,
        editInstrumentAvailabilityTime: true,
        fapSecretariesUserIds: [dummyFapSecretaryWithRole.id + 1],
      },
    ]);
    jest
      .spyOn(fapDataSource, 'getFapProposalsByInstrument')
      .mockResolvedValue([dummyFapProposal]);
    const setAvailabilityTimeSpy = jest.spyOn(
      instrumentDataSource,
      'setAvailabilityTimeOnInstrument'
    );

    await expect(
      instrumentMutations.setAvailabilityTimeOnInstrument(
        dummyFapSecretaryWithRole,
        {
          callId: 1,
          instrumentId: 1,
          availabilityTime: 10,
        }
      )
    ).resolves.toHaveProperty(
      'reason',
      'Setting instrument availability time is not permitted'
    );

    expect(setAvailabilityTimeSpy).not.toHaveBeenCalled();
  });

  test('A FAP secretary cannot change availability time for an instrument used only by another FAP', async () => {
    jest.spyOn(fapDataSource, 'getFapsByCallId').mockResolvedValue([
      {
        ...dummyFap,
        editInstrumentAvailabilityTime: true,
        fapSecretariesUserIds: [dummyFapSecretaryWithRole.id],
      },
      {
        ...dummyFap,
        id: dummyFap.id + 1,
        editInstrumentAvailabilityTime: false,
        fapSecretariesUserIds: [dummyFapSecretaryWithRole.id + 1],
      },
    ]);
    jest
      .spyOn(fapDataSource, 'getFapProposalsByInstrument')
      .mockResolvedValue([{ ...dummyFapProposal, fapId: dummyFap.id + 1 }]);
    const setAvailabilityTimeSpy = jest.spyOn(
      instrumentDataSource,
      'setAvailabilityTimeOnInstrument'
    );

    await expect(
      instrumentMutations.setAvailabilityTimeOnInstrument(
        dummyFapSecretaryWithRole,
        {
          callId: 1,
          instrumentId: 1,
          availabilityTime: 10,
        }
      )
    ).resolves.toHaveProperty(
      'reason',
      'Setting instrument availability time is not permitted'
    );

    expect(setAvailabilityTimeSpy).not.toHaveBeenCalled();
  });

  test('Availability time cannot be set when the instrument is not assigned to the call', async () => {
    const setAvailabilityTimeSpy = jest
      .spyOn(instrumentDataSource, 'setAvailabilityTimeOnInstrument')
      .mockResolvedValue(true);
    jest
      .spyOn(instrumentDataSource, 'getCallsByInstrumentId')
      .mockResolvedValue([]);

    await expect(
      instrumentMutations.setAvailabilityTimeOnInstrument(
        dummyUserOfficerWithRole,
        {
          callId: 1,
          instrumentId: 1,
          availabilityTime: 10,
        }
      )
    ).resolves.toHaveProperty('reason', 'Instrument is not assigned to call');

    expect(setAvailabilityTimeSpy).not.toHaveBeenCalled();
  });

  test('A logged in user officer can submit instrument attached to a call from a Fap', () => {
    return expect(
      instrumentMutations.submitInstrumentInFap(dummyUserOfficerWithRole, {
        instrumentId: 1,
        callId: 1,
        fapId: 1,
      })
    ).resolves.toBe(dummyInstrumentHasProposals);
  });

  describe('Test technique proposal instrument assignment', () => {
    test('A user officer can change the instrument of a technique proposal from any status', () => {
      return expect(
        instrumentMutations.assignTechniqueProposalsToInstruments(
          dummyUserOfficerWithRole,
          {
            proposalPks: [1, 2],
            instrumentIds: [1],
          }
        )
      ).resolves.toEqual({
        instrumentHasProposalIds: [1, 2],
        proposalPks: [1, 2],
        instrumentIds: [1],
        submitted: false,
      });
    });

    test('A scientist cannot change the instrument of a technique proposal from any status', () => {
      return expect(
        instrumentMutations.assignTechniqueProposalsToInstruments(
          dummyInstrumentScientist,
          {
            proposalPks: [1, 2],
            instrumentIds: [1],
          }
        )
      ).resolves.toEqual(
        expect.objectContaining({
          message: expect.stringContaining('forbidden current status'),
        })
      );
    });

    test('A scientist can change the instrument of a technique proposal when the status is under review', () => {
      // @ts-ignore skip type error for testing purposes
      jest.spyOn(proposalDataSource, 'get').mockResolvedValue({
        primaryKey: 1,
        workflowStatusId: 2,
      });

      jest
        .spyOn(statusDataSource, 'getStatusByWorkflowStatusId')
        .mockResolvedValue({
          id: 'UNDER_REVIEW',
          name: 'UNDER_REVIEW',
          description: '',
          isDefault: true,
          entityType: WorkflowType.PROPOSAL,
        });

      return expect(
        instrumentMutations.assignTechniqueProposalsToInstruments(
          dummyInstrumentScientist,
          {
            proposalPks: [1, 2],
            instrumentIds: [1],
          }
        )
      ).resolves.toEqual({
        instrumentHasProposalIds: [1, 2],
        proposalPks: [1, 2],
        instrumentIds: [1],
        submitted: false,
      });
    });

    test('An instrument cannot be assigned if it does not belong to the technique of the proposal', () => {
      // @ts-ignore skip type error for testing purposes
      jest.spyOn(proposalDataSource, 'get').mockResolvedValue({
        primaryKey: 1,
        workflowStatusId: 2,
      });

      jest
        .spyOn(statusDataSource, 'getStatusByWorkflowStatusId')
        .mockResolvedValue({
          id: 'UNDER_REVIEW',
          name: 'UNDER_REVIEW',
          description: '',
          isDefault: true,
          entityType: WorkflowType.PROPOSAL,
        });

      jest
        .spyOn(techniqueDataSource, 'getInstrumentsByTechniqueIds')
        .mockResolvedValue([
          {
            id: 5,
            name: 'Inst 1',
            shortCode: 'INST_1',
            description: '',
            managerUserId: 1,
          },
        ]);

      return expect(
        instrumentMutations.assignTechniqueProposalsToInstruments(
          dummyInstrumentScientist,
          {
            proposalPks: [1, 2],
            instrumentIds: [1],
          }
        )
      ).resolves.toEqual(
        expect.objectContaining({
          message: expect.stringContaining(
            'instrument does not belong to proposal techniques'
          ),
        })
      );
    });

    test('An instrument can be assigned if it belongs to the technique of the proposal', () => {
      jest
        .spyOn(techniqueDataSource, 'getInstrumentsByTechniqueIds')
        .mockResolvedValue([
          {
            id: 1,
            name: 'Inst 1',
            shortCode: 'INST_1',
            description: '',
            managerUserId: 1,
          },
        ]);

      jest
        .spyOn(statusDataSource, 'getStatusByWorkflowStatusId')
        .mockResolvedValue({
          id: 'UNDER_REVIEW',
          name: 'UNDER_REVIEW',
          description: '',
          isDefault: true,
          entityType: WorkflowType.PROPOSAL,
        });

      return expect(
        instrumentMutations.assignTechniqueProposalsToInstruments(
          dummyInstrumentScientist,
          {
            proposalPks: [1, 2],
            instrumentIds: [1],
          }
        )
      ).resolves.toEqual({
        instrumentHasProposalIds: [1, 2],
        proposalPks: [1, 2],
        instrumentIds: [1],
        submitted: false,
      });
    });
  });
});
