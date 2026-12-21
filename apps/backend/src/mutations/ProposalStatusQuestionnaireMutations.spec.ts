import 'reflect-metadata';
import { container } from 'tsyringe';

import ProposalStatusQuestionnaireMutations from './ProposalStatusQuestionnaireMutations';
import { Tokens } from '../config/Tokens';
import { ProposalDataSourceMock } from '../datasources/mockups/ProposalDataSource';
import { ProposalStatusQuestionnaireDataSourceMock } from '../datasources/mockups/ProposalStatusQuestionnaireDataSource';
import {
  dummyInstrumentScientist,
  dummyUserNotOnProposalWithRole,
  dummyUserOfficerWithRole,
} from '../datasources/mockups/UserDataSource';
import { WorkflowDataSource } from '../datasources/WorkflowDataSource';
import { isRejection } from '../models/Rejection';
import { WorkflowStatusVisibleRole } from '../models/WorkflowStatusVisibleRole';

const mutations = container.resolve(ProposalStatusQuestionnaireMutations);

// An instrument scientist who is not assigned to the proposal; the status
// grants the role access, so they can read it
const instrumentScientist = {
  ...dummyUserNotOnProposalWithRole,
  currentRole: dummyInstrumentScientist.currentRole,
};
const roleId = instrumentScientist.currentRole!.id;

const mockVisibleRoles = (
  roles: { roleId: number; templateId: number | null }[]
) => {
  const workflowDataSource = container.resolve<WorkflowDataSource>(
    Tokens.WorkflowDataSource
  );
  jest
    .spyOn(workflowDataSource, 'getWorkflowStatusVisibleRoles')
    .mockResolvedValue(
      roles.map((r) => new WorkflowStatusVisibleRole(1, r.roleId, r.templateId))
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
