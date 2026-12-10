import React from 'react';

import { AnswerRenderer } from 'components/questionary/QuestionaryComponentRegistry';

const MultipleChoiceAnswerRenderer: AnswerRenderer = ({ value, question }) => (
  <span data-cy={`answer-${question.naturalKey}`}>{value.join(', ')}</span>
);

export default MultipleChoiceAnswerRenderer;
