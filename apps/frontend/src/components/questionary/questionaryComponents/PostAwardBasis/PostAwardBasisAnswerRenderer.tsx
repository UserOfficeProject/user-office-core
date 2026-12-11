import React from 'react';

import { AnswerRenderer } from 'components/questionary/QuestionaryComponentRegistry';
import { SettingsId } from 'generated/sdk';
import { useFormattedDateTime } from 'hooks/admin/useFormattedDateTime';

type DateRange = { from?: string; to?: string } | null | undefined;

const PostAwardDates = ({
  preferredDates,
  nonPreferredDates,
}: {
  preferredDates: DateRange;
  nonPreferredDates: DateRange;
}) => {
  const { toFormattedDateTime } = useFormattedDateTime({
    settingsFormatToUse: SettingsId.DATE_TIME_FORMAT,
    shouldUseTimeZone: false,
  });

  const formatRange = (range: DateRange) =>
    range?.from && range?.to
      ? `${toFormattedDateTime(range.from)} : ${toFormattedDateTime(range.to)}`
      : 'Left blank';

  return (
    <span>
      Preferred: {formatRange(preferredDates)}
      <br />
      Non-preferred: {formatRange(nonPreferredDates)}
    </span>
  );
};

const PostAwardBasisAnswerRenderer: AnswerRenderer = ({ value }) => {
  if (!value) {
    return <span>Left blank</span>;
  }

  return (
    <PostAwardDates
      preferredDates={value.preferredDates}
      nonPreferredDates={value.nonPreferredDates}
    />
  );
};

export default PostAwardBasisAnswerRenderer;
