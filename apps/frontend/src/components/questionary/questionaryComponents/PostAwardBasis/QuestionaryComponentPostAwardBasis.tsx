import FormControl from '@mui/material/FormControl';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import { useFormikContext } from 'formik';
import { DateTime } from 'luxon';
import React, { useEffect } from 'react';

import { BasicComponentProps } from 'components/proposal/IBasicComponentProps';
import { PostAwardBasisConfig } from 'generated/sdk';

import { DateTimeRangeField } from '../DateTimeRangePicker/DateTimeRangeField';
import Hint from '../Hint';

type DateRange = { from: string; to: string };

// Stored the same way as a DATE_TIME_RANGE answer
type DateTimeRangeValue = { dateTimeRanges: DateRange[] } | null;

type PostAwardBasisFormValues = {
  preferredDates?: DateRange;
  nonPreferredDates?: DateRange;
};

const toAnswerValue = (range?: DateRange): DateTimeRangeValue =>
  range ? { dateTimeRanges: [range] } : null;

const toFormValue = (value?: DateTimeRangeValue) => {
  const range = value?.dateTimeRanges?.[0];

  return range
    ? { from: DateTime.fromISO(range.from), to: DateTime.fromISO(range.to) }
    : undefined;
};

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

  const isError = !!errors[id];
  const { values, setFieldValue } =
    useFormikContext<PostAwardBasisFormValues>();

  // Writes the selected date ranges to the db after the user selects them.
  useEffect(() => {
    onComplete({
      preferredDates: toAnswerValue(values.preferredDates),
      nonPreferredDates: toAnswerValue(values.nonPreferredDates),
    });
  }, [values.preferredDates, values.nonPreferredDates]);

  // Sets the UI from the db on page load.
  useEffect(() => {
    const preferredDates = toFormValue(answer?.value?.preferredDates);
    const nonPreferredDates = toFormValue(answer?.value?.nonPreferredDates);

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

      {enablePreferredDates && (
        <DateTimeRangeField
          name="preferredDates"
          label="Preferred dates"
          id="preferred-dates-input"
          dataCy="preferred-dates"
          required={required}
        />
      )}

      {enableNonPreferredDates && (
        <DateTimeRangeField
          name="nonPreferredDates"
          label="Non-preferred dates"
          id="non-preferred-dates-input"
          dataCy="non-preferred-dates"
        />
      )}

      <Hint>{tooltip}</Hint>

      {isError && <FormHelperText>{errors[id]?.toString()}</FormHelperText>}
    </FormControl>
  );
}
