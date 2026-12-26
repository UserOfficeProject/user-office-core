import 'reflect-metadata';
import { container } from 'tsyringe';

import ProposalMutations from './ProposalMutations';
import { Tokens } from '../config/Tokens';
import {
  CallDataSourceMock,
  dummyCall,
} from '../datasources/mockups/CallDataSource';
import { ExperimentDataSourceMock } from '../datasources/mockups/ExperimentDataSource';
import {
  dummyInstrumentWithManagementTime,
  InstrumentDataSourceMock,
} from '../datasources/mockups/InstrumentDataSource';
import {
  dummyProposal,
  dummyProposalSubmitted,
  dummyProposalWithNotActiveCall,
  ProposalDataSourceMock,
} from '../datasources/mockups/ProposalDataSource';
import { StatusDataSourceMock } from '../datasources/mockups/StatusDataSource';
import {
  dummyInstrumentScientist,
  dummyInstrumentScientistWithDerivedRole,
  dummyPrincipalInvestigatorWithRole,
  dummyUserNotOnProposal,
  dummyUserNotOnProposalWithRole,
  dummyUserOfficerWithRole,
  dummyUserWithRole,
} from '../datasources/mockups/UserDataSource';
import { WorkflowDataSourceMock } from '../datasources/mockups/WorkflowDataSource';
import { Experiment, ExperimentStatus } from '../models/Experiment';
import { Proposal } from '../models/Proposal';
import { isRejection, Rejection } from '../models/Rejection';
import { Status } from '../models/Status';
import { UserWithRole } from '../models/User';
import { WorkflowType } from '../models/Workflow';
import { WorkflowStatus } from '../models/WorkflowStatus';

const proposalMutations = container.resolve(ProposalMutations);

let proposalDataSource: ProposalDataSourceMock;
let statusDataSource: StatusDataSourceMock;
let workflowDataSource: WorkflowDataSourceMock;
let instrumentDataSource: InstrumentDataSourceMock;
let experimentDataSource: ExperimentDataSourceMock;
let callDataSource: CallDataSourceMock;

beforeEach(() => {
  proposalDataSource = container.resolve<ProposalDataSourceMock>(
    Tokens.ProposalDataSource
  );
  proposalDataSource.init();

  statusDataSource = container.resolve<StatusDataSourceMock>(
    Tokens.StatusDataSource
  );

  workflowDataSource = container.resolve<WorkflowDataSourceMock>(
    Tokens.WorkflowDataSource
  );

  instrumentDataSource = container.resolve<InstrumentDataSourceMock>(
    Tokens.InstrumentDataSource
  );

  experimentDataSource = container.resolve<ExperimentDataSourceMock>(
    Tokens.ExperimentDataSource
  );

  callDataSource = container.resolve<CallDataSourceMock>(Tokens.CallDataSource);
});

test('A user on the proposal can update its title if it is in edit mode', () => {
  const newTitle = 'New Title';
  const newAbstract = 'New Abstract';

  return expect(
    proposalMutations.update(dummyUserWithRole, {
      proposalPk: 1,
      title: newTitle,
      abstract: newAbstract,
    })
  ).resolves.toHaveProperty('title', newTitle);
});

test('A user can not create a proposal with blank title and abstract', () => {
  const newTitle = '';
  const newAbstract = '';

  return expect(
    proposalMutations.update(dummyUserWithRole, {
      proposalPk: 1,
      title: newTitle,
      abstract: newAbstract,
    })
  ).resolves.toBeInstanceOf(Rejection);
});

test('A user on the proposal can not update its title if it is not in edit mode', async () => {
  return expect(
    proposalMutations.update(dummyUserWithRole, {
      proposalPk: dummyProposalSubmitted.primaryKey,
      title: 'title',
      abstract: 'abstract',
    })
  ).resolves.toBeInstanceOf(Rejection);
});

test('A user-officer can update a proposal', async () => {
  const newTitle = 'New Title';
  const newAbstract = 'New Abstract';

  return expect(
    proposalMutations.update(dummyUserOfficerWithRole, {
      proposalPk: 1,
      title: newTitle,
      abstract: newAbstract,
    })
  ).resolves.toHaveProperty('title', newTitle);
});

test('A user-officer can update a proposal even if the call is not active', async () => {
  const newTitle = 'New Title';
  const newAbstract = 'New Abstract';

  return expect(
    proposalMutations.update(dummyUserOfficerWithRole, {
      proposalPk: dummyProposalWithNotActiveCall.primaryKey,
      title: newTitle,
      abstract: newAbstract,
    })
  ).resolves.toHaveProperty('title', newTitle);
});

test('A user-officer can update submitted proposal', async () => {
  const newTitle = 'New Title';
  const newAbstract = 'New Abstract';
  await proposalMutations.submit(dummyUserOfficerWithRole, { proposalPk: 1 });

  return expect(
    proposalMutations.update(dummyUserOfficerWithRole, {
      proposalPk: 1,
      title: newTitle,
      abstract: newAbstract,
    })
  ).resolves.toHaveProperty('title', newTitle);
});

test('A user-officer can submit proposal even if the call is not active', async () => {
  const result = await proposalMutations.submit(dummyUserOfficerWithRole, {
    proposalPk: dummyProposalWithNotActiveCall.primaryKey,
  });

  return expect(isRejection(result)).toBe(false);
});

test('A user-officer can update a proposals score in submit mode', async () => {
  const newProposerId = 99;
  const newTitle = 'New Title';
  const newAbstract = 'New Abstract';
  await proposalMutations.submit(dummyUserOfficerWithRole, { proposalPk: 1 });

  return expect(
    proposalMutations.update(dummyUserOfficerWithRole, {
      proposalPk: 1,
      proposerId: newProposerId,
      title: newTitle,
      abstract: newAbstract,
    })
  ).resolves.toHaveProperty('proposerId', newProposerId);
});

test('A user can not update a proposals score mode', async () => {
  const newProposerId = 99;

  return expect(
    proposalMutations.update(dummyUserWithRole, {
      proposalPk: dummyProposalSubmitted.primaryKey,
      proposerId: newProposerId,
      title: 'title',
      abstract: 'abstract',
    })
  ).resolves.toBeInstanceOf(Rejection);
});

test('A user not on a proposal can not update it', () => {
  return expect(
    proposalMutations.update(dummyUserNotOnProposalWithRole, {
      proposalPk: 1,
      proposerId: dummyUserNotOnProposal.id,
      title: 'title',
      abstract: 'abstract',
    })
  ).resolves.toBeInstanceOf(Rejection);
});

test('A proposal cannot contain duplicate co-proposers', async () => {
  const pi = 1;
  const duplicateCoI = 4;
  const coIs = [2, 3, duplicateCoI, duplicateCoI];

  const updateResult = await proposalMutations.update(dummyUserWithRole, {
    proposalPk: 1,
    title: 'newTitle',
    abstract: 'newAbstract',
    users: coIs,
    proposerId: pi,
  });

  expect(updateResult).toEqual(
    expect.objectContaining({
      reason: 'Proposal contains a duplicate user',
      context: expect.objectContaining({
        duplicateUser: duplicateCoI,
      }),
    })
  );
});

test('A proposal PI cannot also be a co-proposer', async () => {
  const pi = 1;
  const coIs = [pi, 2, 3];

  const updateResult = await proposalMutations.update(dummyUserWithRole, {
    proposalPk: 1,
    title: 'newTitle',
    abstract: 'newAbstract',
    users: coIs,
    proposerId: pi,
  });

  expect(updateResult).toEqual(
    expect.objectContaining({
      reason: 'Proposal contains a duplicate user',
      context: expect.objectContaining({
        duplicateUser: pi,
      }),
    })
  );
});

//Submit

test('A user officer can not reject a proposal that does not exist', () => {
  return expect(
    proposalMutations.submit(dummyUserOfficerWithRole, { proposalPk: 99 })
  ).resolves.toHaveProperty(
    'reason',
    'Can not submit proposal, because proposal not found'
  );
});

test('A user officer can submit a proposal', () => {
  return expect(
    proposalMutations.submit(dummyUserOfficerWithRole, { proposalPk: 1 })
  ).resolves.toHaveProperty('submitted', true);
});

test('A user officer can not submit a proposal that does not exist', () => {
  return expect(
    proposalMutations.submit(dummyUserOfficerWithRole, { proposalPk: -1 })
  ).resolves.toHaveProperty(
    'reason',
    'Can not submit proposal, because proposal not found'
  );
});

test('A user on the proposal can submit a proposal', () => {
  return expect(
    proposalMutations.submit(dummyUserWithRole, { proposalPk: 1 })
  ).resolves.toHaveProperty('submitted', true);
});

test('A user on the proposal can not submit a proposal if the call is not active', async () => {
  const result = await proposalMutations.submit(dummyUserWithRole, {
    proposalPk: 3,
  });

  return expect(isRejection(result)).toBe(true);
});

test('A user not on the proposal cannot submit a proposal', () => {
  return expect(
    proposalMutations.submit(dummyUserNotOnProposalWithRole, { proposalPk: 1 })
  ).resolves.toHaveProperty(
    'reason',
    'Unauthorized submission of the proposal'
  );
});

test('A non-logged in user cannot submit a proposal', () => {
  return expect(
    proposalMutations.submit(null, { proposalPk: 1 })
  ).resolves.toHaveProperty('reason', 'NOT_LOGGED_IN');
});

test('User officer can delete a proposal', () => {
  return expect(
    proposalMutations.delete(dummyUserOfficerWithRole, { proposalPk: 1 })
  ).resolves.toBeInstanceOf(Proposal);
});

test('User cannot delete a proposal', () => {
  return expect(
    proposalMutations.delete(dummyUserNotOnProposalWithRole, { proposalPk: 1 })
  ).resolves.not.toBeInstanceOf(Proposal);
});

test('Principal investigator can delete a proposal', () => {
  return expect(
    proposalMutations.delete(dummyPrincipalInvestigatorWithRole, {
      proposalPk: 1,
    })
  ).resolves.toBeInstanceOf(Proposal);
});

test('Principal investigator can not delete submitted proposal', async () => {
  return expect(
    proposalMutations.delete(dummyPrincipalInvestigatorWithRole, {
      proposalPk: dummyProposalSubmitted.primaryKey,
    })
  ).resolves.toHaveProperty(
    'reason',
    'Can not delete proposal because proposal is submitted'
  );
});

test('Has to be logged in to create proposal', () => {
  return expect(
    proposalMutations.create(null, { callId: 1 })
  ).resolves.not.toBeInstanceOf(Proposal);
});

test('Can create a proposal', () => {
  return expect(
    proposalMutations.create(dummyUserWithRole, { callId: 1 })
  ).resolves.toBeInstanceOf(Proposal);
});

test('User officer can set final status of a proposal', () => {
  return expect(
    proposalMutations.admin(dummyUserOfficerWithRole, {
      proposalPk: 1,
      finalStatus: 1,
      managementTimeAllocations: [{ instrumentId: 1, value: 1 }],
    })
  ).resolves.toBeInstanceOf(Proposal);
});

test('User cannot set final status of a proposal', () => {
  return expect(
    proposalMutations.admin(dummyUserNotOnProposalWithRole, {
      proposalPk: 1,
      finalStatus: 1,
      managementTimeAllocations: [{ instrumentId: 1, value: 1 }],
    })
  ).resolves.not.toBeInstanceOf(Proposal);
});

test('User cannot import a proposal', () => {
  return expect(
    proposalMutations.import(dummyUserWithRole, {
      submitterId: 1,
      referenceNumber: '21219999',
      callId: 1,
      submittedDate: new Date(),
      title: 'title',
      abstract: 'abstract',
    })
  ).resolves.not.toBeInstanceOf(Proposal);
});

test('User Officer can import a legacy proposal', () => {
  return expect(
    proposalMutations.import(dummyUserOfficerWithRole, {
      submitterId: 1,
      referenceNumber: '21219999',
      callId: 1,
      submittedDate: new Date(),
      title: 'title',
      abstract: 'abstract',
    })
  ).resolves.toBeInstanceOf(Proposal);
});

test('Proposal import is creating a proposal', () => {
  return expect(
    proposalMutations.import(dummyUserOfficerWithRole, {
      submitterId: 1,
      referenceNumber: '21219999',
      callId: 1,
      submittedDate: new Date(),
      title: 'title',
      abstract: 'abstract',
    })
  ).resolves.toHaveProperty('proposerId', 1);
});

test('Proposal import is updating the proposal', async () => {
  await proposalMutations.import(dummyUserOfficerWithRole, {
    submitterId: 1,
    referenceNumber: '21219999',
    callId: 1,
    submittedDate: new Date(),
    title: 'new title',
    abstract: 'abstract',
  });

  return expect(
    proposalDataSource.proposalsUpdated[0] //Hacky
  ).toHaveProperty('title', 'new title');
});

test('Proposal import is submitting the proposal', () => {
  return expect(
    proposalMutations.import(dummyUserOfficerWithRole, {
      submitterId: 1,
      referenceNumber: '21219999',
      callId: 1,
      submittedDate: new Date(),
      title: 'title',
      abstract: 'abstract',
    })
  ).resolves.toHaveProperty('proposalId', '21219999');
});

test('Proposal cannot be submitted without a call', () => {
  return expect(
    proposalMutations.import(dummyUserOfficerWithRole, {
      submitterId: 1,
      referenceNumber: '21219999',
      callId: -1,
      submittedDate: new Date(),
      title: 'title',
      abstract: 'abstract',
    })
  ).resolves.not.toBeInstanceOf(Proposal);
});

test('Proposal can be submitted with techniques and instrument', () => {
  return expect(
    proposalMutations.import(dummyUserOfficerWithRole, {
      submitterId: 1,
      referenceNumber: '21219999',
      callId: -1,
      submittedDate: new Date(),
      techniqueIds: [1, 2],
      instrumentId: 1,
      title: 'title',
      abstract: 'abstract',
    })
  ).resolves.not.toBeInstanceOf(Proposal);
});

describe('Test technique proposal change status', () => {
  const draftId = 1;
  const submittedId = 2;
  const underReviewId = 3;
  const approvedId = 4;
  const unsuccessfulId = 5;
  const finishedId = 6;
  const nonTechniqueProposalId = 7;
  const expiredId = 7;

  const dummyProposalStatuses = [
    new Status('DRAFT', 'Draft', '', true, WorkflowType.PROPOSAL),
    new Status(
      'SUBMITTED_LOCKED',
      'Submitted (locked)',
      '',
      false,
      WorkflowType.PROPOSAL
    ),
    new Status(
      'UNDER_REVIEW',
      'Under review',
      '',
      false,
      WorkflowType.PROPOSAL
    ),
    new Status('APPROVED', 'Approved', '', false, WorkflowType.PROPOSAL),
    new Status(
      'UNSUCCESSFUL',
      'Unsuccessful',
      '',
      false,
      WorkflowType.PROPOSAL
    ),
    new Status('FINISHED', 'Finished', '', false, WorkflowType.PROPOSAL),
    new Status(
      'NON-TP',
      'Non-technique proposal',
      '',
      false,
      WorkflowType.PROPOSAL
    ),
  ];

  const dummyWorkflowStatuses = [
    new WorkflowStatus(draftId, 1, 'DRAFT', 0, 0),
    new WorkflowStatus(submittedId, 1, 'SUBMITTED_LOCKED', 0, 0),
    new WorkflowStatus(underReviewId, 1, 'UNDER_REVIEW', 0, 0),
    new WorkflowStatus(approvedId, 1, 'APPROVED', 0, 0),
    new WorkflowStatus(unsuccessfulId, 1, 'UNSUCCESSFUL', 0, 0),
    new WorkflowStatus(finishedId, 1, 'FINISHED', 0, 0),
    new WorkflowStatus(nonTechniqueProposalId, 1, 'NON-TP', 0, 0),
  ];

  beforeEach(() => {
    jest.restoreAllMocks();

    jest
      .spyOn(statusDataSource, 'getAllStatuses')
      .mockResolvedValue(dummyProposalStatuses);

    jest
      .spyOn(workflowDataSource, 'getWorkflowStatus')
      .mockImplementation((id: number) => {
        return Promise.resolve(
          dummyWorkflowStatuses.find((ws) => ws.workflowStatusId === id) || null
        );
      });
  });

  test('A scientist cannot change status when a proposal is a draft', async () => {
    jest.spyOn(proposalDataSource, 'getProposalsByPks').mockResolvedValue([
      {
        ...dummyProposal,
        primaryKey: 1,
        workflowStatusId: submittedId,
      },
      {
        ...dummyProposal,
        primaryKey: 2,
        workflowStatusId: draftId,
      },
    ]);

    return expect(
      proposalMutations.changeTechniqueProposalsStatus(
        dummyInstrumentScientist,
        {
          workflowStatusId: underReviewId,
          proposalPks: [1, 2],
        }
      )
    ).resolves.toEqual(
      expect.objectContaining({
        message: expect.stringContaining('unmodifiable current status'),
      })
    );
  });

  test('A scientist cannot change status when a proposal is finished', async () => {
    jest.spyOn(proposalDataSource, 'getProposalsByPks').mockResolvedValue([
      {
        ...dummyProposal,
        primaryKey: 1,
        workflowStatusId: submittedId,
      },
      {
        ...dummyProposal,
        primaryKey: 2,
        workflowStatusId: finishedId,
      },
    ]);

    return expect(
      proposalMutations.changeTechniqueProposalsStatus(
        dummyInstrumentScientist,
        {
          workflowStatusId: underReviewId,
          proposalPks: [1, 2],
        }
      )
    ).resolves.toEqual(
      expect.objectContaining({
        message: expect.stringContaining('unmodifiable current status'),
      })
    );
  });

  test('A scientist cannot change status when a proposal is unsuccessful', async () => {
    jest.spyOn(proposalDataSource, 'getProposalsByPks').mockResolvedValue([
      {
        ...dummyProposal,
        primaryKey: 1,
        workflowStatusId: submittedId,
      },
      {
        ...dummyProposal,
        primaryKey: 2,
        workflowStatusId: unsuccessfulId,
      },
    ]);

    return expect(
      proposalMutations.changeTechniqueProposalsStatus(
        dummyInstrumentScientist,
        {
          workflowStatusId: underReviewId,
          proposalPks: [1, 2],
        }
      )
    ).resolves.toEqual(
      expect.objectContaining({
        message: expect.stringContaining('unmodifiable current status'),
      })
    );
  });

  test('A scientist cannot change status when a proposal is already in the status', async () => {
    jest.spyOn(proposalDataSource, 'getProposalsByPks').mockResolvedValue([
      {
        ...dummyProposal,
        primaryKey: 1,
        workflowStatusId: submittedId,
      },
      {
        ...dummyProposal,
        primaryKey: 2,
        workflowStatusId: underReviewId,
      },
    ]);

    return expect(
      proposalMutations.changeTechniqueProposalsStatus(
        dummyInstrumentScientist,
        {
          workflowStatusId: underReviewId,
          proposalPks: [1, 2],
        }
      )
    ).resolves.toEqual(
      expect.objectContaining({
        message: expect.stringContaining('same status'),
      })
    );
  });

  test('A scientist cannot change status when a non-technique proposal status is provided', async () => {
    jest.spyOn(proposalDataSource, 'getProposalsByPks').mockResolvedValue([
      {
        ...dummyProposal,
        primaryKey: 1,
        workflowStatusId: submittedId,
      },
      {
        ...dummyProposal,
        primaryKey: 2,
        workflowStatusId: submittedId,
      },
    ]);

    return expect(
      proposalMutations.changeTechniqueProposalsStatus(
        dummyInstrumentScientist,
        {
          workflowStatusId: nonTechniqueProposalId,
          proposalPks: [1, 2],
        }
      )
    ).resolves.toEqual(
      expect.objectContaining({
        message: expect.stringContaining('forbidden new status'),
      })
    );
  });

  test('A scientist cannot change status to draft', async () => {
    jest.spyOn(proposalDataSource, 'getProposalsByPks').mockResolvedValue([
      {
        ...dummyProposal,
        primaryKey: 1,
        workflowStatusId: underReviewId,
      },
      {
        ...dummyProposal,
        primaryKey: 2,
        workflowStatusId: underReviewId,
      },
    ]);

    return expect(
      proposalMutations.changeTechniqueProposalsStatus(
        dummyInstrumentScientist,
        {
          workflowStatusId: draftId,
          proposalPks: [1, 2],
        }
      )
    ).resolves.toEqual(
      expect.objectContaining({
        message: expect.stringContaining('forbidden new status'),
      })
    );
  });

  test('A scientist cannot change status to expired', async () => {
    jest.spyOn(proposalDataSource, 'getProposalsByPks').mockResolvedValue([
      {
        ...dummyProposal,
        primaryKey: 1,
        workflowStatusId: submittedId,
      },
      {
        ...dummyProposal,
        primaryKey: 2,
        workflowStatusId: underReviewId,
      },
    ]);

    return expect(
      proposalMutations.changeTechniqueProposalsStatus(
        dummyInstrumentScientist,
        {
          workflowStatusId: expiredId,
          proposalPks: [1, 2],
        }
      )
    ).resolves.toEqual(
      expect.objectContaining({
        message: expect.stringContaining('forbidden new status'),
      })
    );
  });

  test('A scientist cannot change status to submitted', async () => {
    jest.spyOn(proposalDataSource, 'getProposalsByPks').mockResolvedValue([
      {
        ...dummyProposal,
        primaryKey: 1,
        workflowStatusId: underReviewId,
      },
      {
        ...dummyProposal,
        primaryKey: 2,
        workflowStatusId: underReviewId,
      },
    ]);

    return expect(
      proposalMutations.changeTechniqueProposalsStatus(
        dummyInstrumentScientist,
        {
          workflowStatusId: submittedId,
          proposalPks: [1, 2],
        }
      )
    ).resolves.toEqual(
      expect.objectContaining({
        message: expect.stringContaining('forbidden new status'),
      })
    );
  });

  test('A scientist cannot change status when the current status and new status cannot connect', async () => {
    jest.spyOn(proposalDataSource, 'getProposalsByPks').mockResolvedValue([
      {
        ...dummyProposal,
        primaryKey: 1,
        workflowStatusId: underReviewId,
      },
      {
        ...dummyProposal,
        primaryKey: 2,
        workflowStatusId: approvedId,
      },
    ]);

    return expect(
      proposalMutations.changeTechniqueProposalsStatus(
        dummyInstrumentScientist,
        {
          workflowStatusId: finishedId,
          proposalPks: [1, 2],
        }
      )
    ).resolves.toEqual(
      expect.objectContaining({
        message: expect.stringContaining('forbidden status transition'),
      })
    );
  });

  test('A scientist can change status to an allowed status', async () => {
    jest.spyOn(proposalDataSource, 'getProposalsByPks').mockResolvedValue([
      {
        ...dummyProposal,
        primaryKey: 1,
        workflowStatusId: submittedId,
      },
      {
        ...dummyProposal,
        primaryKey: 2,
        workflowStatusId: submittedId,
      },
    ]);

    return expect(
      proposalMutations.changeTechniqueProposalsStatus(
        dummyInstrumentScientist,
        {
          workflowStatusId: underReviewId,
          proposalPks: [1, 2],
        }
      )
    ).resolves.toEqual(
      expect.objectContaining({
        proposals: expect.arrayContaining([
          expect.objectContaining({
            primaryKey: 1,
            workflowStatusId: underReviewId,
          }),
          expect.objectContaining({
            primaryKey: 2,
            workflowStatusId: underReviewId,
          }),
        ]),
      })
    );
  });

  test('An instrument scientist cannot approve a proposal from submitted status', async () => {
    jest.spyOn(proposalDataSource, 'getProposalsByPks').mockResolvedValue([
      {
        ...dummyProposal,
        primaryKey: 1,
        workflowStatusId: submittedId,
      },
    ]);

    const createSpy = jest
      .spyOn(experimentDataSource, 'create')
      .mockResolvedValue({} as Experiment);

    const result = await proposalMutations.changeTechniqueProposalsStatus(
      dummyInstrumentScientist,
      {
        workflowStatusId: approvedId,
        proposalPks: [1],
      }
    );

    // NOTE: the experiment must not be created when the transition is rejected
    expect(createSpy).not.toHaveBeenCalled();

    expect(result).toEqual(
      expect.objectContaining({
        message: expect.stringContaining('forbidden status transition'),
      })
    );
  });

  test('A user officer can change to/from any status', async () => {
    jest.spyOn(proposalDataSource, 'getProposalsByPks').mockResolvedValue([
      {
        ...dummyProposal,
        primaryKey: 1,
        workflowStatusId: submittedId,
      },
      {
        ...dummyProposal,
        primaryKey: 2,
        workflowStatusId: finishedId,
      },
    ]);

    return expect(
      proposalMutations.changeTechniqueProposalsStatus(
        dummyUserOfficerWithRole,
        {
          workflowStatusId: draftId,
          proposalPks: [1, 2],
        }
      )
    ).resolves.toEqual(
      expect.objectContaining({
        proposals: expect.arrayContaining([
          expect.objectContaining({
            primaryKey: 1,
            workflowStatusId: draftId,
          }),
          expect.objectContaining({
            primaryKey: 2,
            workflowStatusId: draftId,
          }),
        ]),
      })
    );
  });

  describe('Experiment creation on approval', () => {
    beforeEach(() => {
      jest
        .spyOn(experimentDataSource, 'getExperimentsByProposalPk')
        .mockResolvedValue([]);
    });

    test('A scientist approving a proposal without experiment creates an active experiment', async () => {
      jest.spyOn(proposalDataSource, 'getProposalsByPks').mockResolvedValue([
        {
          ...dummyProposal,
          primaryKey: 1,
          workflowStatusId: underReviewId,
        },
      ]);

      const createSpy = jest
        .spyOn(experimentDataSource, 'create')
        .mockImplementation(async (experiment) => {
          return {
            experimentPk: 10,
            experimentId: 'EXPERIMENT-1',
            createdAt: new Date(),
            updatedAt: new Date(),
            ...experiment,
          } as Experiment;
        });

      const result = await proposalMutations.changeTechniqueProposalsStatus(
        dummyInstrumentScientist,
        {
          workflowStatusId: approvedId,
          proposalPks: [1],
        }
      );

      expect(result).toEqual(
        expect.objectContaining({
          proposals: expect.arrayContaining([
            expect.objectContaining({
              primaryKey: 1,
              workflowStatusId: approvedId,
            }),
          ]),
        })
      );

      expect(createSpy).toHaveBeenCalledTimes(1);
      const createdExperiment = createSpy.mock.calls[0][0];

      expect(createdExperiment).toEqual(
        expect.objectContaining({
          proposalPk: 1,
          scheduledEventId: null,
          status: ExperimentStatus.ACTIVE,
          localContactId: null,
          instrumentId: dummyInstrumentWithManagementTime.id,
        })
      );

      // startsAt is now, endsAt is exactly one year after startsAt
      const startsAt = new Date(createdExperiment.startsAt);
      const endsAt = new Date(createdExperiment.endsAt);

      expect(Math.abs(Date.now() - startsAt.getTime())).toBeLessThan(10_000);
      expect(endsAt.getFullYear()).toBe(startsAt.getFullYear() + 1);
      expect(endsAt.getMonth()).toBe(startsAt.getMonth());
      expect(endsAt.getDate()).toBe(startsAt.getDate());
    });

    test('A scientist with a derived instrument scientist role can also trigger experiment creation on approval', async () => {
      jest.spyOn(proposalDataSource, 'getProposalsByPks').mockResolvedValue([
        {
          ...dummyProposal,
          primaryKey: 1,
          workflowStatusId: underReviewId,
        },
      ]);

      const createSpy = jest
        .spyOn(experimentDataSource, 'create')
        .mockResolvedValue({} as Experiment);

      const result = await proposalMutations.changeTechniqueProposalsStatus(
        dummyInstrumentScientistWithDerivedRole,
        {
          workflowStatusId: approvedId,
          proposalPks: [1],
        }
      );

      expect(result).toEqual(
        expect.objectContaining({
          proposals: expect.arrayContaining([
            expect.objectContaining({
              primaryKey: 1,
              workflowStatusId: approvedId,
            }),
          ]),
        })
      );

      expect(createSpy).toHaveBeenCalledTimes(1);
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          proposalPk: 1,
          status: ExperimentStatus.ACTIVE,
        })
      );
    });

    test('A scientist approving a proposal that already has an experiment does not create another experiment', async () => {
      jest.spyOn(proposalDataSource, 'getProposalsByPks').mockResolvedValue([
        {
          ...dummyProposal,
          primaryKey: 1,
          workflowStatusId: underReviewId,
        },
      ]);

      jest
        .spyOn(experimentDataSource, 'getExperimentsByProposalPk')
        .mockResolvedValue([{}] as Experiment[]);

      const createSpy = jest
        .spyOn(experimentDataSource, 'create')
        .mockResolvedValue({} as Experiment);

      const result = await proposalMutations.changeTechniqueProposalsStatus(
        dummyInstrumentScientist,
        {
          workflowStatusId: approvedId,
          proposalPks: [1],
        }
      );

      expect(result).toEqual(
        expect.objectContaining({
          proposals: expect.arrayContaining([
            expect.objectContaining({
              primaryKey: 1,
              workflowStatusId: approvedId,
            }),
          ]),
        })
      );

      expect(createSpy).not.toHaveBeenCalled();
    });

    test('A failure to create the experiment prevents the proposal from being approved', async () => {
      jest.spyOn(proposalDataSource, 'getProposalsByPks').mockResolvedValue([
        {
          ...dummyProposal,
          primaryKey: 1,
          workflowStatusId: underReviewId,
        },
      ]);

      const createSpy = jest
        .spyOn(experimentDataSource, 'create')
        .mockRejectedValue(new Error('Experiment creation failed'));

      const result = await proposalMutations.changeTechniqueProposalsStatus(
        dummyInstrumentScientist,
        {
          workflowStatusId: approvedId,
          proposalPks: [1],
        }
      );

      if (!isRejection(result)) {
        throw new Error(`Expected a rejection, got: ${JSON.stringify(result)}`);
      }

      expect(result.message).toContain(
        'Could not change status as experiment creation failed for approved technique proposal'
      );

      expect(createSpy).toHaveBeenCalledTimes(1);
    });

    test('A scientist approving multiple proposals without experiments creates one draft experiment per proposal', async () => {
      jest.spyOn(proposalDataSource, 'getProposalsByPks').mockResolvedValue([
        {
          ...dummyProposal,
          primaryKey: 1,
          workflowStatusId: underReviewId,
        },
        {
          ...dummyProposal,
          primaryKey: 2,
          workflowStatusId: underReviewId,
        },
      ]);

      const createSpy = jest
        .spyOn(experimentDataSource, 'create')
        .mockResolvedValue({} as Experiment);

      const result = await proposalMutations.changeTechniqueProposalsStatus(
        dummyInstrumentScientist,
        {
          workflowStatusId: approvedId,
          proposalPks: [1, 2],
        }
      );

      expect(result).toEqual(
        expect.objectContaining({
          proposals: expect.arrayContaining([
            expect.objectContaining({
              primaryKey: 1,
              workflowStatusId: approvedId,
            }),
            expect.objectContaining({
              primaryKey: 2,
              workflowStatusId: approvedId,
            }),
          ]),
        })
      );

      expect(createSpy).toHaveBeenCalledTimes(2);
      const createdProposalPks = createSpy.mock.calls.map(
        (call) => call[0].proposalPk
      );

      expect([...createdProposalPks].sort()).toEqual([1, 2]);
    });

    test('A scientist cannot approve a proposal without an instrument assigned', async () => {
      jest.spyOn(proposalDataSource, 'getProposalsByPks').mockResolvedValue([
        {
          ...dummyProposal,
          primaryKey: 1,
          workflowStatusId: underReviewId,
        },
      ]);

      jest
        .spyOn(instrumentDataSource, 'getInstrumentsByProposalPk')
        .mockResolvedValue([]);

      const createSpy = jest
        .spyOn(experimentDataSource, 'create')
        .mockResolvedValue({} as Experiment);

      const result = await proposalMutations.changeTechniqueProposalsStatus(
        dummyInstrumentScientist,
        {
          workflowStatusId: approvedId,
          proposalPks: [1],
        }
      );

      expect(result).toEqual(
        expect.objectContaining({
          message: expect.stringContaining('forbidden status transition'),
        })
      );

      expect(createSpy).not.toHaveBeenCalled();
    });

    test('A user officer approving a proposal without experiment creates an active experiment', async () => {
      jest.spyOn(proposalDataSource, 'getProposalsByPks').mockResolvedValue([
        {
          ...dummyProposal,
          primaryKey: 1,
          workflowStatusId: underReviewId,
        },
      ]);

      const createSpy = jest
        .spyOn(experimentDataSource, 'create')
        .mockImplementation(async (experiment) => {
          return {
            experimentPk: 10,
            experimentId: 'EXPERIMENT-1',
            createdAt: new Date(),
            updatedAt: new Date(),
            ...experiment,
          } as Experiment;
        });

      const result = await proposalMutations.changeTechniqueProposalsStatus(
        dummyUserOfficerWithRole,
        {
          workflowStatusId: approvedId,
          proposalPks: [1],
        }
      );

      expect(result).toEqual(
        expect.objectContaining({
          proposals: expect.arrayContaining([
            expect.objectContaining({
              primaryKey: 1,
              workflowStatusId: approvedId,
            }),
          ]),
        })
      );

      expect(createSpy).toHaveBeenCalledTimes(1);
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          proposalPk: 1,
          scheduledEventId: null,
          status: ExperimentStatus.ACTIVE,
          localContactId: null,
          instrumentId: dummyInstrumentWithManagementTime.id,
        })
      );
    });

    test('An API access token approving a proposal without experiment creates an active experiment', async () => {
      jest.spyOn(proposalDataSource, 'getProposalsByPks').mockResolvedValue([
        {
          ...dummyProposal,
          primaryKey: 1,
          workflowStatusId: underReviewId,
        },
      ]);

      const createSpy = jest
        .spyOn(experimentDataSource, 'create')
        .mockResolvedValue({} as Experiment);

      const apiAccessToken: UserWithRole = {
        ...dummyUserWithRole,
        isApiAccessToken: true,
        accessPermissions: {
          'ProposalMutations.changeTechniqueProposalsStatus': true,
        },
      };

      const result = await proposalMutations.changeTechniqueProposalsStatus(
        apiAccessToken,
        {
          workflowStatusId: approvedId,
          proposalPks: [1],
        }
      );

      expect(result).toEqual(
        expect.objectContaining({
          proposals: expect.arrayContaining([
            expect.objectContaining({
              primaryKey: 1,
              workflowStatusId: approvedId,
            }),
          ]),
        })
      );

      expect(createSpy).toHaveBeenCalledTimes(1);
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          proposalPk: 1,
          status: ExperimentStatus.ACTIVE,
        })
      );
    });

    test('A user officer can approve a proposal from draft status and create an active experiment', async () => {
      jest.spyOn(proposalDataSource, 'getProposalsByPks').mockResolvedValue([
        {
          ...dummyProposal,
          primaryKey: 1,
          workflowStatusId: draftId,
        },
      ]);

      const createSpy = jest
        .spyOn(experimentDataSource, 'create')
        .mockResolvedValue({} as Experiment);

      const result = await proposalMutations.changeTechniqueProposalsStatus(
        dummyUserOfficerWithRole,
        {
          workflowStatusId: approvedId,
          proposalPks: [1],
        }
      );

      expect(result).toEqual(
        expect.objectContaining({
          proposals: expect.arrayContaining([
            expect.objectContaining({
              primaryKey: 1,
              workflowStatusId: approvedId,
            }),
          ]),
        })
      );

      expect(createSpy).toHaveBeenCalledTimes(1);
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          proposalPk: 1,
          status: ExperimentStatus.ACTIVE,
        })
      );
    });

    test('A user officer cannot approve a proposal without an instrument assigned', async () => {
      jest.spyOn(proposalDataSource, 'getProposalsByPks').mockResolvedValue([
        {
          ...dummyProposal,
          primaryKey: 1,
          workflowStatusId: underReviewId,
        },
      ]);

      jest
        .spyOn(instrumentDataSource, 'getInstrumentsByProposalPk')
        .mockResolvedValue([]);

      const createSpy = jest
        .spyOn(experimentDataSource, 'create')
        .mockResolvedValue({} as Experiment);

      const result = await proposalMutations.changeTechniqueProposalsStatus(
        dummyUserOfficerWithRole,
        {
          workflowStatusId: approvedId,
          proposalPks: [1],
        }
      );

      expect(result).toEqual(
        expect.objectContaining({
          message: expect.stringContaining('no instrument is assigned'),
        })
      );

      expect(createSpy).not.toHaveBeenCalled();
    });

    test('A scientist cannot approve a proposal when the call has no ESI template configured', async () => {
      jest.spyOn(proposalDataSource, 'getProposalsByPks').mockResolvedValue([
        {
          ...dummyProposal,
          primaryKey: 1,
          workflowStatusId: underReviewId,
        },
      ]);

      jest
        .spyOn(callDataSource, 'getCall')
        .mockResolvedValue({ ...dummyCall, esiTemplateId: undefined });

      const createSpy = jest
        .spyOn(experimentDataSource, 'create')
        .mockResolvedValue({} as Experiment);

      const result = await proposalMutations.changeTechniqueProposalsStatus(
        dummyInstrumentScientist,
        {
          workflowStatusId: approvedId,
          proposalPks: [1],
        }
      );

      expect(result).toEqual(
        expect.objectContaining({
          message: expect.stringContaining(
            'has no Experiment Safety template configured'
          ),
        })
      );

      expect(createSpy).not.toHaveBeenCalled();
    });

    test('A user officer cannot approve a proposal when the call has no ESI template configured', async () => {
      jest.spyOn(proposalDataSource, 'getProposalsByPks').mockResolvedValue([
        {
          ...dummyProposal,
          primaryKey: 1,
          workflowStatusId: underReviewId,
        },
      ]);

      jest
        .spyOn(callDataSource, 'getCall')
        .mockResolvedValue({ ...dummyCall, esiTemplateId: undefined });

      const createSpy = jest
        .spyOn(experimentDataSource, 'create')
        .mockResolvedValue({} as Experiment);

      const result = await proposalMutations.changeTechniqueProposalsStatus(
        dummyUserOfficerWithRole,
        {
          workflowStatusId: approvedId,
          proposalPks: [1],
        }
      );

      expect(result).toEqual(
        expect.objectContaining({
          message: expect.stringContaining(
            'has no Experiment Safety template configured'
          ),
        })
      );

      expect(createSpy).not.toHaveBeenCalled();
    });
  });
});
