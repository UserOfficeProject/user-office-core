import FormControl from '@mui/material/FormControl';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import { AdapterLuxon as DateAdapter } from '@mui/x-date-pickers/AdapterLuxon';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { DateTime } from 'luxon';
import React, { useEffect, useState } from 'react';

import DayTimeRangePicker from 'components/common/FormikUIDayTimeRangePicker';
import { BasicComponentProps } from 'components/proposal/IBasicComponentProps';
import { DateTimeRangeConfig } from 'generated/sdk';
import { useFormattedDateTime } from 'hooks/admin/useFormattedDateTime';

import Hint from '../Hint';

type StartEndDate = { from: DateTime; to: DateTime };

// The answer holds ISO strings when loaded from the db, and DateTimes once the
// user has picked a range in this session.
const toDateTime = (value: DateTime | string) =>
  DateTime.isDateTime(value) ? value : DateTime.fromISO(value);

const getStartEndDate = (
  answerValue: BasicComponentProps['answer']['value']
): StartEndDate | undefined => {
  const dateTimeRange = answerValue?.dateTimeRanges?.[0];

  return dateTimeRange
    ? { from: toDateTime(dateTimeRange.from), to: toDateTime(dateTimeRange.to) }
    : undefined;
};

export function QuestionaryComponentDateTimeRangePicker(
  props: BasicComponentProps
) {
  const { answer, onComplete, formikProps } = props;
  const { errors } = formikProps;

  const {
    question: { id, question },
  } = answer;

  const { tooltip, required } = answer.config as DateTimeRangeConfig;
  const { timezone } = useFormattedDateTime();

  const isError = !!errors[id];
  const fieldName = `${id}_startEndDate`;

  // Like the boolean question, the value shown comes from the answer, not from
  // the questionary step's Formik values, so it survives the step form
  // reinitialising when another answer changes.
  const [stateValue, setStateValue] = useState<StartEndDate | undefined>(
    getStartEndDate(answer.value)
  );

  useEffect(() => {
    setStateValue(getStartEndDate(answer.value));
  }, [answer]);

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
        {/*
         * DayTimeRangePicker is written as a Formik Field component, so it is
         * given its field and form props directly. Its value is the answer and
         * a change is written straight to the answer with onComplete.
         */}
        <DayTimeRangePicker
          label={`Start and End date (${timezone})`}
          id="start-end-call-input"
          field={{ ...formikProps.getFieldProps(fieldName), value: stateValue }}
          meta={formikProps.getFieldMeta(fieldName)}
          form={{
            ...formikProps,
            setFieldValue: async (_name, value: StartEndDate) => {
              onComplete({ dateTimeRanges: [value] });
            },
          }}
        />
      </LocalizationProvider>

      <Hint>{tooltip}</Hint>

      {isError && <FormHelperText>{errors[id]?.toString()}</FormHelperText>}
    </FormControl>
  );
}
