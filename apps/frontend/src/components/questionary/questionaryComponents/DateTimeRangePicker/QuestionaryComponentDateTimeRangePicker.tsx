import FormControl from '@mui/material/FormControl';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import { useFormikContext } from 'formik';
import { DateTime } from 'luxon';
import React, { useEffect } from 'react';

import { BasicComponentProps } from 'components/proposal/IBasicComponentProps';
import { DateTimeRangeConfig } from 'generated/sdk';

import { DateTimeRangeField } from './DateTimeRangeField';
import Hint from '../Hint';

export function QuestionaryComponentDateTimeRangePicker(
  props: BasicComponentProps
) {
  const {
    answer,
    onComplete,
    formikProps: { errors },
  } = props;

  const {
    question: { id, question },
  } = answer;

  const { tooltip, required } = answer.config as DateTimeRangeConfig;

  const isError = !!errors[id];
  const { values, setFieldValue } = useFormikContext<{
    startEndDate: { from: string; to: string };
  }>();

  // Writes dateTimeRange to db after the user selects it.
  useEffect(() => {
    onComplete({ dateTimeRanges: [values.startEndDate] });
  }, [values.startEndDate]);

  // Sets the UI from the db on page load.
  useEffect(() => {
    const dateTimeRange = answer?.value?.dateTimeRanges?.[0];

    if (dateTimeRange) {
      setFieldValue('startEndDate', {
        from: DateTime.fromISO(dateTimeRange.from),
        to: DateTime.fromISO(dateTimeRange.to),
      });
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

      <DateTimeRangeField
        name="startEndDate"
        label="Start and End date"
        id="start-end-call-input"
        dataCy="start-end-date"
        required
      />

      <Hint>{tooltip}</Hint>

      {isError && <FormHelperText>{errors[id]?.toString()}</FormHelperText>}
    </FormControl>
  );
}
