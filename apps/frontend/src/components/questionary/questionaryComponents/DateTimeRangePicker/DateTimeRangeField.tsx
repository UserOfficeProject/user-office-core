import { useTheme } from '@mui/material/styles';
import { AdapterLuxon as DateAdapter } from '@mui/x-date-pickers/AdapterLuxon';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { Field } from 'formik';
import React from 'react';

import DayTimeRangePicker from 'components/common/FormikUIDayTimeRangePicker';
import { useFormattedDateTime } from 'hooks/admin/useFormattedDateTime';

type DateTimeRangeFieldProps = {
  name: string;
  label: string;
  id: string;
  dataCy: string;
  required?: boolean;
};

/** The Formik date time range input used by the DATE_TIME_RANGE question. */
export function DateTimeRangeField({
  name,
  label,
  id,
  dataCy,
  required = false,
}: DateTimeRangeFieldProps) {
  const theme = useTheme();
  const { format: dateTimeFormat, timezone } = useFormattedDateTime();

  return (
    <LocalizationProvider dateAdapter={DateAdapter}>
      <Field
        name={name}
        label={`${label} (${timezone})`}
        id={id}
        format={dateTimeFormat}
        ampm={false}
        component={DayTimeRangePicker}
        inputProps={{ placeholder: dateTimeFormat }}
        allowSameDateSelection
        textField={{
          fullWidth: true,
          required,
          'data-cy': dataCy,
        }}
        desktopModeMediaQuery={theme.breakpoints.up('sm')}
        required={required}
      />
    </LocalizationProvider>
  );
}
