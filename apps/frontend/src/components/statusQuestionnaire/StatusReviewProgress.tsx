import Chip, { ChipProps } from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React from 'react';

import {
  ProposalStatusReview,
  StatusReviewState,
  UserRole,
} from 'generated/sdk';
import { useCheckAccess } from 'hooks/common/useCheckAccess';

const STATE_LABELS: Record<
  StatusReviewState,
  { text: string; color: ChipProps['color'] }
> = {
  [StatusReviewState.NOT_STARTED]: { text: 'not started', color: 'default' },
  [StatusReviewState.DRAFT]: { text: 'draft', color: 'warning' },
  [StatusReviewState.SUBMITTED]: { text: 'submitted', color: 'success' },
};

type StatusReviewProgressProps = {
  reviews: Pick<
    ProposalStatusReview,
    'workflowStatusId' | 'roleId' | 'roleTitle' | 'name' | 'state'
  >[];
};

/**
 * How many of the reviews in the proposal's current status are done, with a
 * label for each.
 */
const StatusReviewProgress = ({ reviews }: StatusReviewProgressProps) => {
  const isUserOfficer = useCheckAccess([UserRole.USER_OFFICER]);
  const done = reviews.filter(
    ({ state }) => state === StatusReviewState.SUBMITTED
  ).length;

  return (
    <Stack
      direction="row"
      spacing={1}
      useFlexGap
      sx={{ alignItems: 'center', flexWrap: 'wrap' }}
      data-cy="status-review-progress"
    >
      <Typography variant="subtitle1">
        {done} of {reviews.length} reviews done
        {/* Other roles are not told about reviews they cannot see */}
        {!isUserOfficer && ' (only those you can see)'}
      </Typography>
      {reviews.map((review) => (
        <Chip
          key={`${review.workflowStatusId}-${review.roleId}`}
          size="small"
          color={STATE_LABELS[review.state].color}
          label={`${review.name || review.roleTitle}: ${STATE_LABELS[review.state].text}`}
        />
      ))}
    </Stack>
  );
};

export default StatusReviewProgress;
