import { logger } from '@user-office-software/duo-logger';

import { emailActionHandler } from './emailActionHandler';
import { AdminDataSourceMock } from '../../../datasources/mockups/AdminDataSource';
import {
  ExperimentDataSourceMock,
  UpcomingExperimentWithExperiment,
} from '../../../datasources/mockups/ExperimentDataSource';
import {
  basicDummyUser,
  UserDataSourceMock,
} from '../../../datasources/mockups/UserDataSource';
import { ExperimentSafety } from '../../../models/Experiment';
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

test('sends the displayed experiment reference to every configured recipient group', async () => {
  const getExperiment = jest
    .spyOn(ExperimentDataSourceMock.prototype, 'getExperiment')
    .mockResolvedValue(experiment);

  await emailActionHandler(statusAction, [experimentSafety]);

  for (const [, template] of templates) {
    expect(SkipSendMailService.prototype.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        content: { template },
        substitution_data: expect.objectContaining({
          experimentNumber: 'EXP-2026-0042',
          experimentSafety,
        }),
      })
    );
  }
  expect(getExperiment).toHaveBeenCalledTimes(1);
  expect(getExperiment).toHaveBeenCalledWith(experimentSafety.experimentPk);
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
