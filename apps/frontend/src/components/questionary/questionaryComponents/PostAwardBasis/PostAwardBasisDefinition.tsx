import EventAvailableIcon from '@mui/icons-material/EventAvailable';
import React from 'react';

import defaultRenderer from 'components/questionary/DefaultQuestionRenderer';
import { DataType } from 'generated/sdk';

import PostAwardBasisAnswerRenderer from './PostAwardBasisAnswerRenderer';
import { QuestionaryComponentPostAwardBasis } from './QuestionaryComponentPostAwardBasis';
import { QuestionPostAwardBasisForm } from './QuestionPostAwardBasisForm';
import { QuestionTemplateRelationPostAwardBasisForm } from './QuestionTemplateRelationPostAwardBasisForm';
import { QuestionaryComponentDefinition } from '../../QuestionaryComponentRegistry';

export const postAwardBasisDefinition: QuestionaryComponentDefinition = {
  dataType: DataType.POST_AWARD_BASIS,
  name: 'Post Award Basis',
  questionaryComponent: QuestionaryComponentPostAwardBasis,
  questionForm: () => QuestionPostAwardBasisForm,
  questionTemplateRelationForm: () =>
    QuestionTemplateRelationPostAwardBasisForm,
  // the dates are stored as this question's answer, so it must produce one
  readonly: false,
  creatable: false,
  icon: <EventAvailableIcon />,
  renderers: {
    questionRenderer: defaultRenderer.questionRenderer,
    answerRenderer: PostAwardBasisAnswerRenderer,
  },
  createYupValidationSchema: null,
  getYupInitialValue: ({ answer }) => answer.value,
};
