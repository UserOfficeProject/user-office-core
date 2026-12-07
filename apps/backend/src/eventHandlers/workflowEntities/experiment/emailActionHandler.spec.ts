import { logger } from '@user-office-software/duo-logger';

import { emailActionHandler } from './emailActionHandler';
import { AdminDataSourceMock } from '../../../datasources/mockups/AdminDataSource';
import {
  ExperimentDataSourceMock,
  UpcomingExperimentWithExperiment,
} from '../../../datasources/mockups/ExperimentDataSource';
import { ProposalDataSourceMock } from '../../../datasources/mockups/ProposalDataSource';
import {
  basicDummyUser,
  UserDataSourceMock,
} from '../../../datasources/mockups/UserDataSource';
import { ExperimentSafety, ExperimentStatus } from '../../../models/Experiment';
import { Settings, SettingsId } from '../../../models/Settings';
import {
  ConnectionHasStatusAction,
  StatusActionType,
} from '../../../models/StatusAction';
import { EmailStatusActionRecipients } from '../../../resolvers/types/StatusActionConfig';
import { SkipSendMailService } from '../../MailService/SkipSendMailService';

const experiment = {
  ...UpcomingExperimentWithExperiment,
  experimentId: 'EXP-2026-0042',
  startsAt: new Date('2026-01-10T08:00:00+01:00'),
  endsAt: new Date('2026-01-11T17:00:00+01:00'),
};
const submittedAt = new Date('2026-01-05T12:00:00Z');
const experimentSafety = new ExperimentSafety(
  42,
  experiment.experimentPk,
  10,
  submittedAt,
  1,
  1,
  null,
  null,
  submittedAt,
  submittedAt,
  null,
  null,
  null,
  null
);
const templates = [
  [EmailStatusActionRecipients.PI, 'esf-submitted'],
  [
    EmailStatusActionRecipients.INSTRUMENT_SCIENTISTS,
    'instrument-scientist-esf-review',
  ],
  [EmailStatusActionRecipients.EXPERIMENT_SAFETY_REVIEWERS, 'esr-esf-review'],
] as const;
const statusAction = new ConnectionHasStatusAction(
  1,
  1,
  1,
  StatusActionType.EMAIL,
  {
    recipientsWithEmailTemplate: templates.map(([name, id]) => ({
      recipient: { name },
      emailTemplate: { id, name: id },
    })),
  }
);

beforeEach(() => {
  jest
    .spyOn(AdminDataSourceMock.prototype, 'getSetting')
    .mockResolvedValue(
      new Settings(
        SettingsId.EXPERIMENT_SAFETY_REVIEW_EMAIL,
        'safety@example.test',
        ''
      )
    );
  jest
    .spyOn(UserDataSourceMock.prototype, 'getBasicUserInfo')
    .mockResolvedValue(basicDummyUser);
  jest.spyOn(SkipSendMailService.prototype, 'sendMail').mockResolvedValue({
    results: {
      id: 'test',
      total_accepted_recipients: 1,
      total_rejected_recipients: 0,
    },
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('sends experiment and proposal template variables to every configured recipient group', async () => {
  const getExperiment = jest
    .spyOn(ExperimentDataSourceMock.prototype, 'getExperiment')
    .mockResolvedValue(experiment);
  const getProposal = jest.spyOn(ProposalDataSourceMock.prototype, 'get');

  await emailActionHandler(statusAction, [experimentSafety]);

  for (const [, template] of templates) {
    expect(SkipSendMailService.prototype.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        content: { template },
        substitution_data: expect.objectContaining({
          experimentNumber: 'EXP-2026-0042',
          experiment: {
            experimentId: 'EXP-2026-0042',
            startsAt: '2026-01-10T07:00:00.000Z',
            endsAt: '2026-01-11T16:00:00.000Z',
            status: ExperimentStatus.ACTIVE,
          },
          proposal: { proposalId: 'shortCode', title: 'title' },
          experimentSafety,
        }),
      })
    );
  }
  expect(getExperiment).toHaveBeenCalledTimes(1);
  expect(getExperiment).toHaveBeenCalledWith(experimentSafety.experimentPk);
  expect(getProposal).toHaveBeenCalledTimes(1);
  expect(getProposal).toHaveBeenCalledWith(experiment.proposalPk);
});

test('still notifies safety reviewers when the proposal is missing', async () => {
  jest
    .spyOn(ExperimentDataSourceMock.prototype, 'getExperiment')
    .mockResolvedValue(experiment);
  jest.spyOn(ProposalDataSourceMock.prototype, 'get').mockResolvedValue(null);
  const logError = jest.spyOn(logger, 'logError');
  const sendMail = jest.mocked(SkipSendMailService.prototype.sendMail);

  await emailActionHandler(statusAction, [experimentSafety]);

  expect(sendMail).toHaveBeenCalled();
  for (const [message] of sendMail.mock.calls) {
    expect(message.content.template).toBe('esr-esf-review');
    expect(message.substitution_data).toMatchObject({
      experimentNumber: experiment.experimentId,
      proposal: null,
    });
  }
  expect(logError).toHaveBeenCalledWith(
    'Proposal not found for experiment safety email',
    {
      proposalPk: experiment.proposalPk,
      experimentSafetyPk: experimentSafety.experimentSafetyPk,
    }
  );
});

test('logs and skips the email when the experiment no longer exists', async () => {
  jest
    .spyOn(ExperimentDataSourceMock.prototype, 'getExperiment')
    .mockResolvedValue(null);
  const logError = jest.spyOn(logger, 'logError');

  await emailActionHandler(statusAction, [experimentSafety]);

  expect(SkipSendMailService.prototype.sendMail).not.toHaveBeenCalled();
  expect(logError).toHaveBeenCalledWith(
    'Experiment not found for experiment safety email',
    {
      experimentPk: experimentSafety.experimentPk,
      experimentSafetyPk: experimentSafety.experimentSafetyPk,
    }
  );
});
