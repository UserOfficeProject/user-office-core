import FormControl from '@mui/material/FormControl';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import { useTheme } from '@mui/material/styles';
import { AdapterLuxon as DateAdapter } from '@mui/x-date-pickers/AdapterLuxon';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { Field, useFormikContext } from 'formik';
import { DateTime } from 'luxon';
import React, { useEffect } from 'react';

import DayTimeRangePicker from 'components/common/FormikUIDayTimeRangePicker';
import { BasicComponentProps } from 'components/proposal/IBasicComponentProps';
import { useFormattedDateTime } from 'hooks/admin/useFormattedDateTime';

import Hint from '../Hint';

// TODO: replace with the generated type once PostAwardBasisConfig exists in the backend schema
type PostAwardBasisConfig = {
  tooltip?: string;
  required?: boolean;
  enablePreferredDates?: boolean;
  enableNonPreferredDates?: boolean;
};

type DateRange = { from: string; to: string };

type PostAwardBasisFormValues = {
  preferredDates?: DateRange;
  nonPreferredDates?: DateRange;
};

const toDateTimeRange = (range?: DateRange) =>
  range
    ? { from: DateTime.fromISO(range.from), to: DateTime.fromISO(range.to) }
    : undefined;

export function QuestionaryComponentPostAwardBasis(props: BasicComponentProps) {
  const {
    answer,
    onComplete,
    formikProps: { errors },
  } = props;

  const {
    question: { id, question },
  } = answer;

  const { tooltip, required, enablePreferredDates, enableNonPreferredDates } =
    answer.config as PostAwardBasisConfig;
  const { format: dateTimeFormat, timezone } = useFormattedDateTime();

  const isError = !!errors[id];
  const theme = useTheme();
  const { values, setFieldValue } =
    useFormikContext<PostAwardBasisFormValues>();

  // Writes the selected date ranges to the db after the user selects them.
  useEffect(() => {
    onComplete({
      preferredDates: values.preferredDates,
      nonPreferredDates: values.nonPreferredDates,
    });
  }, [values.preferredDates, values.nonPreferredDates]);

  // Sets the UI from the db on page load.
  useEffect(() => {
    const preferredDates = toDateTimeRange(answer?.value?.preferredDates);
    const nonPreferredDates = toDateTimeRange(answer?.value?.nonPreferredDates);

    if (preferredDates) {
      setFieldValue('preferredDates', preferredDates);
    }
    if (nonPreferredDates) {
      setFieldValue('nonPreferredDates', nonPreferredDates);
    }
  }, []);

  return (
    <FormControl margin="dense" error={isError} required={required}>
      <FormLabel
        sx={{
          mb: 1,
          fontWeight: 500,
          color: 'text.primary',
        }}
      >
        {question}
      </FormLabel>

      <LocalizationProvider dateAdapter={DateAdapter}>
        {enablePreferredDates && (
          <Field
            name="preferredDates"
            label={`Preferred dates (${timezone})`}
            id="preferred-dates-input"
            format={dateTimeFormat}
            ampm={false}
            component={DayTimeRangePicker}
            inputProps={{ placeholder: dateTimeFormat }}
            allowSameDateSelection
            textField={{
              fullWidth: true,
              required: true,
              'data-cy': 'preferred-dates',
            }}
            desktopModeMediaQuery={theme.breakpoints.up('sm')}
            required
          />
        )}

        {enableNonPreferredDates && (
          <Field
            name="nonPreferredDates"
            label={`Non-preferred dates (${timezone})`}
            id="non-preferred-dates-input"
            format={dateTimeFormat}
            ampm={false}
            component={DayTimeRangePicker}
            inputProps={{ placeholder: dateTimeFormat }}
            allowSameDateSelection
            textField={{
              fullWidth: true,
              'data-cy': 'non-preferred-dates',
            }}
            desktopModeMediaQuery={theme.breakpoints.up('sm')}
          />
        )}
      </LocalizationProvider>

      <Hint>{tooltip}</Hint>

      {isError && <FormHelperText>{errors[id]?.toString()}</FormHelperText>}
    </FormControl>
  );
}
