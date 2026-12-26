import React from 'react';

import { AnswerRenderer } from 'components/questionary/QuestionaryComponentRegistry';

import { DateTimeRangeAnswerValueRenderer } from '../DateTimeRangePicker/DateTimeRangeAnswerRenderer';

type DateTimeRangeValue =
  | { dateTimeRanges?: { from?: string; to?: string }[] }
  | null
  | undefined;

const RangeValue = ({ value }: { value: DateTimeRangeValue }) =>
  value?.dateTimeRanges?.length ? (
    <DateTimeRangeAnswerValueRenderer value={value} />
  ) : (
    <span>Left blank</span>
  );

const PostAwardBasisAnswerRenderer: AnswerRenderer = ({ value }) => {
  if (!value) {
    return <span>Left blank</span>;
  }

  return (
    <span>
      Preferred: <RangeValue value={value.preferredDates} />
      <br />
      Non-preferred: <RangeValue value={value.nonPreferredDates} />
    </span>
  );
};

export default PostAwardBasisAnswerRenderer;
