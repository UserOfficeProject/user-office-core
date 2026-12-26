import 'reflect-metadata';
import { container } from 'tsyringe';

import ProposalStatusQuestionnaireMutations from './ProposalStatusQuestionnaireMutations';
import { ProposalAuthorization } from '../auth/ProposalAuthorization';
import { ProposalStatusQuestionnaireAuthorization } from '../auth/ProposalStatusQuestionnaireAuthorization';
import { Tokens } from '../config/Tokens';
import { ProposalDataSourceMock } from '../datasources/mockups/ProposalDataSource';
import { ProposalStatusQuestionnaireDataSourceMock } from '../datasources/mockups/ProposalStatusQuestionnaireDataSource';
import {
  dummyFapReviewerWithRole,
  dummyInstrumentScientist,
  dummyUserNotOnProposalWithRole,
  dummyUserOfficerWithRole,
  dummyUserWithRole,
} from '../datasources/mockups/UserDataSource';
import { WorkflowDataSource } from '../datasources/WorkflowDataSource';
import { StatusReviewState } from '../models/ProposalStatusReview';
import { isRejection } from '../models/Rejection';
import { WorkflowStatusVisibleRole } from '../models/WorkflowStatusVisibleRole';
import ProposalStatusQuestionnaireQueries from '../queries/ProposalStatusQuestionnaireQueries';
import WorkflowQueries from '../queries/WorkflowQueries';

const mutations = container.resolve(ProposalStatusQuestionnaireMutations);
const queries = container.resolve(ProposalStatusQuestionnaireQueries);
const statusQuestionnaireAuth = container.resolve(
  ProposalStatusQuestionnaireAuthorization
);
const proposalAuth = container.resolve<ProposalAuthorization>(
  Tokens.ProposalAuthorization
);

// An instrument scientist who is not assigned to the proposal; the status
// grants the role access, so they can read it
const instrumentScientist = {
  ...dummyUserNotOnProposalWithRole,
  currentRole: dummyInstrumentScientist.currentRole,
};
const roleId = instrumentScientist.currentRole!.id;

// A FAP reviewer who is not on the proposal either; picked on the status so
// they can see it
const fapReviewer = {
  ...dummyUserNotOnProposalWithRole,
  currentRole: dummyFapReviewerWithRole.currentRole,
};
const fapReviewerRoleId = fapReviewer.currentRole!.id;

const mockVisibleRoles = (
  roles: {
    roleId: number;
    templateId: number | null;
    answerReaderRoleIds?: number[];
    questionnaireName?: string;
  }[]
) => {
  const workflowDataSource = container.resolve<WorkflowDataSource>(
    Tokens.WorkflowDataSource
  );
  jest
    .spyOn(workflowDataSource, 'getWorkflowStatusVisibleRoles')
    .mockResolvedValue(
      roles.map(
        (r) =>
          new WorkflowStatusVisibleRole(
            1,
            r.roleId,
            r.templateId,
            r.answerReaderRoleIds ?? [],
            r.questionnaireName ?? null
          )
      )
    );
  jest
    .spyOn(workflowDataSource, 'getWorkflowStatusVisibleRoleIds')
    .mockResolvedValue(roles.map((r) => r.roleId));
};

beforeEach(() => {
  container.resolve<ProposalDataSourceMock>(Tokens.ProposalDataSource).init();
  container
    .resolve<ProposalStatusQuestionnaireDataSourceMock>(
      Tokens.ProposalStatusQuestionnaireDataSource
    )
    .init();
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('A picked role with a template starts one shared questionnaire', async () => {
  mockVisibleRoles([{ roleId, templateId: 1 }]);

  const first = await mutations.startStatusQuestionnaire(
    instrumentScientist,
    1
  );
  const second = await mutations.startStatusQuestionnaire(
    instrumentScientist,
    1
  );

  expect(isRejection(first)).toBe(false);
  expect(second).toEqual(first);
});

test('A role without a template on the status cannot start a questionnaire', async () => {
  mockVisibleRoles([{ roleId, templateId: null }]);

  const result = await mutations.startStatusQuestionnaire(
    instrumentScientist,
    1
  );

  expect(isRejection(result)).toBe(true);
});

test('A user officer does not start questionnaires', async () => {
  mockVisibleRoles([{ roleId, templateId: 1 }]);

  const result = await mutations.startStatusQuestionnaire(
    dummyUserOfficerWithRole,
    1
  );

  expect(isRejection(result)).toBe(true);
});

test('A submitted questionnaire can not be submitted again', async () => {
  mockVisibleRoles([{ roleId, templateId: 1 }]);

  const started = await mutations.startStatusQuestionnaire(
    instrumentScientist,
    1
  );
  if (isRejection(started)) {
    throw new Error('Expected a questionnaire');
  }

  const submitted = await mutations.submitStatusQuestionnaire(
    instrumentScientist,
    started.id
  );
  const again = await mutations.submitStatusQuestionnaire(
    instrumentScientist,
    started.id
  );

  expect(isRejection(submitted)).toBe(false);
  expect(isRejection(again)).toBe(true);
});

const startAs = async (agent: typeof instrumentScientist) => {
  const started = await mutations.startStatusQuestionnaire(agent, 1);
  if (isRejection(started)) {
    throw new Error('Expected a questionnaire');
  }

  return started;
};

describe('Naming the review', () => {
  test('The name set on the status is shown before and after it is started', async () => {
    mockVisibleRoles([
      { roleId, templateId: 1, questionnaireName: 'Bio review' },
      {
        roleId: fapReviewerRoleId,
        templateId: 1,
        questionnaireName: 'Radioactive review',
      },
    ]);

    const toAnswer = await queries.getStatusQuestionnaireToAnswer(
      instrumentScientist,
      1
    );
    expect(toAnswer?.questionnaireName).toBe('Bio review');

    const started = await startAs(instrumentScientist);
    expect(await queries.getStatusQuestionnaireName(started)).toBe(
      'Bio review'
    );
  });

  test('A review without a name has none', async () => {
    mockVisibleRoles([{ roleId, templateId: 1 }]);
    const started = await startAs(instrumentScientist);

    expect(await queries.getStatusQuestionnaireName(started)).toBeNull();
  });
});

describe('Reading the answers of another role', () => {
  test('A role picked as reader sees submitted answers only', async () => {
    mockVisibleRoles([
      { roleId, templateId: 1, answerReaderRoleIds: [fapReviewerRoleId] },
      { roleId: fapReviewerRoleId, templateId: null },
    ]);
    const started = await startAs(instrumentScientist);

    expect(
      await queries.getStatusQuestionnairesForProposal(fapReviewer, 1)
    ).toEqual([]);
    expect(
      await statusQuestionnaireAuth.hasReadRights(fapReviewer, started)
    ).toBe(false);

    const submitted = await mutations.submitStatusQuestionnaire(
      instrumentScientist,
      started.id
    );
    if (isRejection(submitted)) {
      throw new Error('Expected a submitted questionnaire');
    }

    const readable = await queries.getStatusQuestionnairesForProposal(
      fapReviewer,
      1
    );
    expect(readable.map((q) => q.id)).toEqual([started.id]);
    expect(
      await statusQuestionnaireAuth.hasReadRights(fapReviewer, submitted)
    ).toBe(true);
  });

  test('A role not picked as reader can not read the answers', async () => {
    mockVisibleRoles([
      { roleId, templateId: 1 },
      { roleId: fapReviewerRoleId, templateId: null },
    ]);
    const started = await startAs(instrumentScientist);
    await mutations.submitStatusQuestionnaire(instrumentScientist, started.id);

    expect(
      await queries.getStatusQuestionnairesForProposal(fapReviewer, 1)
    ).toEqual([]);
  });

  test('An applicant can not read the answers, even if picked as reader', async () => {
    // The mock users share role ids, so give this one its own
    const userRoleId = 97;
    const applicant = {
      ...dummyUserWithRole,
      currentRole: { ...dummyUserWithRole.currentRole!, id: userRoleId },
    };
    mockVisibleRoles([
      { roleId, templateId: 1, answerReaderRoleIds: [userRoleId] },
      { roleId: userRoleId, templateId: null },
    ]);
    const started = await startAs(instrumentScientist);
    await mutations.submitStatusQuestionnaire(instrumentScientist, started.id);

    // They can read the proposal itself, just not the answers
    expect(await proposalAuth.hasReadRights(applicant, 1)).toBe(true);
    expect(
      await queries.getStatusQuestionnairesForProposal(applicant, 1)
    ).toEqual([]);
  });

  test('A reader can never change the answers', async () => {
    mockVisibleRoles([
      { roleId, templateId: 1, answerReaderRoleIds: [fapReviewerRoleId] },
      { roleId: fapReviewerRoleId, templateId: null },
    ]);
    const started = await startAs(instrumentScientist);

    expect(
      await statusQuestionnaireAuth.hasWriteRights(fapReviewer, started)
    ).toBe(false);
    expect(
      isRejection(
        await mutations.submitStatusQuestionnaire(fapReviewer, started.id)
      )
    ).toBe(true);
  });

  test('A user officer reads every questionnaire, drafts included', async () => {
    mockVisibleRoles([{ roleId, templateId: 1 }]);
    const started = await startAs(instrumentScientist);

    const readable = await queries.getStatusQuestionnairesForProposal(
      dummyUserOfficerWithRole,
      1
    );
    expect(readable.map((q) => q.id)).toEqual([started.id]);
  });
});

describe('Progress of the reviews in the current status', () => {
  const states = async (agent: typeof instrumentScientist) =>
    (await queries.getStatusReviewsForProposal(agent, 1)).map((review) => [
      review.roleId,
      review.state,
    ]);

  beforeEach(() => {
    mockVisibleRoles([
      { roleId, templateId: 1, answerReaderRoleIds: [fapReviewerRoleId] },
      { roleId: fapReviewerRoleId, templateId: 1 },
      { roleId: 98, templateId: null },
    ]);
  });

  test('A user officer sees every review, also the ones not started', async () => {
    expect(await states(dummyUserOfficerWithRole)).toEqual([
      [roleId, StatusReviewState.NOT_STARTED],
      [fapReviewerRoleId, StatusReviewState.NOT_STARTED],
    ]);

    const started = await startAs(instrumentScientist);
    expect(await states(dummyUserOfficerWithRole)).toContainEqual([
      roleId,
      StatusReviewState.DRAFT,
    ]);

    await mutations.submitStatusQuestionnaire(instrumentScientist, started.id);
    expect(await states(dummyUserOfficerWithRole)).toContainEqual([
      roleId,
      StatusReviewState.SUBMITTED,
    ]);
  });

  test('A reader is not told about the review until it is submitted', async () => {
    const own = [fapReviewerRoleId, StatusReviewState.NOT_STARTED];
    expect(await states(fapReviewer)).toEqual([own]);

    const started = await startAs(instrumentScientist);
    expect(await states(fapReviewer)).toEqual([own]);

    await mutations.submitStatusQuestionnaire(instrumentScientist, started.id);
    expect(await states(fapReviewer)).toEqual([
      [roleId, StatusReviewState.SUBMITTED],
      own,
    ]);
  });

  test('A role that is not a reader never sees the review of another role', async () => {
    const started = await startAs(fapReviewer);
    await mutations.submitStatusQuestionnaire(fapReviewer, started.id);

    expect(await states(instrumentScientist)).toEqual([
      [roleId, StatusReviewState.NOT_STARTED],
    ]);
  });

  test('Only user officers can look up what is set on a status', async () => {
    const workflowQueries = container.resolve(WorkflowQueries);

    expect(
      await workflowQueries.getWorkflowStatusVisibleRoles(
        dummyUserOfficerWithRole,
        1
      )
    ).toHaveLength(3);
    expect(
      await workflowQueries.getWorkflowStatusVisibleRoles(dummyUserWithRole, 1)
    ).toEqual([]);
    expect(
      await workflowQueries.getWorkflowStatusVisibleRoleIds(
        dummyUserWithRole,
        1
      )
    ).toEqual([]);
  });
});

test('Who submitted a review is only shown to those who can read it', async () => {
  mockVisibleRoles([
    { roleId, templateId: 1 },
    { roleId: fapReviewerRoleId, templateId: null },
  ]);
  const started = await startAs(instrumentScientist);
  expect(
    await queries.getSubmittedByName(instrumentScientist, started)
  ).toBeNull();

  const submitted = await mutations.submitStatusQuestionnaire(
    instrumentScientist,
    started.id
  );
  if (isRejection(submitted)) {
    throw new Error('Expected a submitted questionnaire');
  }

  expect(
    await queries.getSubmittedByName(dummyUserOfficerWithRole, submitted)
  ).toEqual(expect.any(String));
  expect(
    await queries.getSubmittedByName(instrumentScientist, submitted)
  ).toEqual(expect.any(String));
  expect(await queries.getSubmittedByName(fapReviewer, submitted)).toBeNull();
});
