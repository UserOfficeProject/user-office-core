import React, { useContext } from 'react';

import { StepDisplayElementFactory } from 'components/questionary/DefaultStepDisplayElementFactory';
import {
  createMissingContextErrorMessage,
  QuestionaryContext,
  QuestionaryContextType,
} from 'components/questionary/QuestionaryContext';
import QuestionaryStepView from 'components/questionary/QuestionaryStepView';
import { PostAwardSubmissionState } from 'models/questionary/postAward/PostAwardSubmissionState';
import { WizardStep } from 'models/questionary/QuestionarySubmissionState';

export interface PostAwardContextType extends QuestionaryContextType {
  state: PostAwardSubmissionState | null;
}

const PostAwardQuestionaryStepView = ({
  topicId,
  isReadonly,
  wizardStep,
}: {
  topicId: number;
  isReadonly: boolean;
  wizardStep: WizardStep;
}) => {
  const { dispatch, state } = useContext(
    QuestionaryContext
  ) as PostAwardContextType;

  if (!state || !dispatch) {
    throw new Error(createMissingContextErrorMessage());
  }

  const isLastStep =
    state.wizardSteps[state.wizardSteps.length - 1] === wizardStep;

  return (
    <QuestionaryStepView
      readonly={isReadonly}
      topicId={topicId}
      onStepComplete={() => {
        if (isLastStep) {
          // there is no submit step, so saving the last topic finishes the form
          dispatch({
            type: 'ITEM_WITH_QUESTIONARY_SUBMITTED',
            itemWithQuestionary: state.proposal,
          });
        }
      }}
    />
  );
};

export class PostAwardStepDisplayElementFactory
  implements StepDisplayElementFactory
{
  getDisplayElement(wizardStep: WizardStep, isReadonly: boolean) {
    switch (wizardStep.type) {
      case 'QuestionaryStep':
        return (
          <PostAwardQuestionaryStepView
            isReadonly={isReadonly}
            topicId={wizardStep.payload.topicId}
            wizardStep={wizardStep}
          />
        );

      default:
        throw new Error(`Unknown step type ${wizardStep.type}`);
    }
  }
}
