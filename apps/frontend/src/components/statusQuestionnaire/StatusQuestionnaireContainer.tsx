import React, { useState } from 'react';

import Questionary from 'components/questionary/Questionary';
import {
  QuestionaryContext,
  QuestionaryContextType,
} from 'components/questionary/QuestionaryContext';
import { TemplateGroupId } from 'generated/sdk';
import createCustomEventHandlers from 'models/questionary/createCustomEventHandlers';
import { QuestionarySubmissionModel } from 'models/questionary/QuestionarySubmissionState';
import { StatusQuestionnaireSubmissionState } from 'models/questionary/statusQuestionnaire/StatusQuestionnaireSubmissionState';
import { StatusQuestionnaireWithQuestionary } from 'models/questionary/statusQuestionnaire/StatusQuestionnaireWithQuestionary';
import useEventHandlers from 'models/questionary/useEventHandlers';

export interface StatusQuestionnaireContextType extends QuestionaryContextType {
  state: StatusQuestionnaireSubmissionState | null;
}

type StatusQuestionnaireContainerProps = {
  statusQuestionnaire: StatusQuestionnaireWithQuestionary;
  onSubmitted?: () => void;
};

export default function StatusQuestionnaireContainer({
  statusQuestionnaire,
  onSubmitted,
}: StatusQuestionnaireContainerProps) {
  const [initialState] = useState(
    new StatusQuestionnaireSubmissionState(statusQuestionnaire)
  );

  const eventHandlers = useEventHandlers(TemplateGroupId.STATUS_QUESTIONNAIRE);
  const customEventHandlers =
    createCustomEventHandlers<StatusQuestionnaireSubmissionState>(
      (_state, action) => {
        if (action.type === 'ITEM_WITH_QUESTIONARY_SUBMITTED') {
          onSubmitted?.();
        }
      }
    );

  const { state, dispatch } = QuestionarySubmissionModel(initialState, [
    eventHandlers,
    customEventHandlers,
  ]);

  const title =
    state.statusQuestionnaire.name ||
    [state.statusQuestionnaire.roleTitle, state.statusQuestionnaire.statusName]
      .filter(Boolean)
      .join(' · ');

  return (
    <QuestionaryContext value={{ state, dispatch }}>
      <Questionary
        title={title || 'Status questionnaire'}
        info={state.statusQuestionnaire.submitted ? 'Submitted' : 'Draft'}
      />
    </QuestionaryContext>
  );
}
