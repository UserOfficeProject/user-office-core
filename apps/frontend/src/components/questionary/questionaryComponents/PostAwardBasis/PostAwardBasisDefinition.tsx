import DescriptionIcon from '@mui/icons-material/Description';
import React from 'react';

import { DataType, ReviewStatus } from 'generated/sdk';
import { FapReviewSubmissionState } from 'models/questionary/fapReview/FapReviewSubmissionState';

import { createFapReviewBasisValidationSchema } from './createFapReviewBasisValidationSchema';
import { QuestionaryComponentFapReviewBasis } from './QuestionaryComponentFapReviewBasis';
import { QuestionFapReviewBasisForm } from './QuestionFapReviewBasisForm';
import { QuestionTemplateRelationFapReviewBasisForm } from './QuestionTemplateRelationFapReviewBasisForm';
import { QuestionaryComponentDefinition } from '../../QuestionaryComponentRegistry';

export const postAwardBasisDefinition: QuestionaryComponentDefinition = {
  dataType: DataType.POST_AWARD_BASIS,
  name: 'Post Award Basis',
  questionaryComponent: QuestionaryComponentFapReviewBasis,
  questionForm: () => QuestionFapReviewBasisForm,
  questionTemplateRelationForm: () =>
    QuestionTemplateRelationFapReviewBasisForm,
  readonly: true,
  creatable: false,
  icon: <DescriptionIcon />,
  createYupValidationSchema: createFapReviewBasisValidationSchema,
  getYupInitialValue: ({ state }) => {
    const fapReviewState = state as FapReviewSubmissionState;

    return {
      comment: fapReviewState.fapReview.comment || '',
      grade: fapReviewState.fapReview.grade?.toString() || '',
      submitted: fapReviewState.fapReview.status === ReviewStatus.SUBMITTED,
    };
  },
};
