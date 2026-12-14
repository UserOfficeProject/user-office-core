import { DateTime } from 'luxon';
import { container } from 'tsyringe';

import { Tokens } from '../../../config/Tokens';
import { AdminDataSource } from '../../../datasources/AdminDataSource';
import { SettingsId } from '../../Settings';

export async function formatAnswerDate(
  value: string | Date,
  settingsId: SettingsId.DATE_FORMAT | SettingsId.DATE_TIME_FORMAT
): Promise<string> {
  const adminDataSource = container.resolve<AdminDataSource>(
    Tokens.AdminDataSource
  );
  const format = (await adminDataSource.getSetting(settingsId))?.settingsValue;

  const dateTime =
    value instanceof Date
      ? DateTime.fromJSDate(value)
      : DateTime.fromISO(value);

  if (!dateTime.isValid) {
    return String(value);
  }

  if (!format) {
    return dateTime.toLocaleString(DateTime.DATETIME_SHORT);
  }

  return dateTime.toFormat(format);
}
