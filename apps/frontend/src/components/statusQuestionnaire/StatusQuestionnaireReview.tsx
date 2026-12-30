import React, { useContext } from 'react';

import { NavigButton } from 'components/common/NavigButton';
import NavigationFragment from 'components/questionary/NavigationFragment';
import {
  createMissingContextErrorMessage,
  QuestionaryContext,
} from 'components/questionary/QuestionaryContext';
import QuestionaryDetails, {
  TableRowData,
} from 'components/questionary/QuestionaryDetails';
import useDataApiWithFeedback from 'utils/useDataApiWithFeedback';
import { FunctionType } from 'utils/utilTypes';
import withConfirm, { WithConfirmType } from 'utils/withConfirm';

import { StatusQuestionnaireContextType } from './StatusQuestionnaireContainer';

type StatusQuestionnaireReviewProps = {
  onComplete?: FunctionType<void>;
  confirm: WithConfirmType;
};

function StatusQuestionnaireReview({
  confirm,
}: StatusQuestionnaireReviewProps) {
  const { api, isExecutingCall } = useDataApiWithFeedback();
  const { state, dispatch } = useContext(
    QuestionaryContext
  ) as StatusQuestionnaireContextType;
  if (!state || !dispatch) {
    throw new Error(createMissingContextErrorMessage());
  }

  const { statusQuestionnaire } = state;
  const isSubmitted = statusQuestionnaire.submitted;

  const additionalDetails: TableRowData[] = [
    ...(statusQuestionnaire.name
      ? [{ label: 'Review', value: statusQuestionnaire.name }]
      : []),
    { label: 'Answered by', value: statusQuestionnaire.roleTitle ?? '' },
    { label: 'Status', value: statusQuestionnaire.statusName ?? '' },
    { label: 'State', value: isSubmitted ? 'Submitted' : 'Draft' },
  ];

  return (
    <>
      <QuestionaryDetails
        questionaryId={statusQuestionnaire.questionaryId}
        additionalDetails={additionalDetails}
        title="Questionnaire answers"
      />
      <NavigationFragment isLoading={isExecutingCall}>
        <NavigButton
          onClick={() =>
            confirm(
              async () => {
                const { submitProposalStatusQuestionnaire } = await api({
                  toastSuccessMessage: 'Questionnaire submitted',
                }).submitProposalStatusQuestionnaire({
                  id: statusQuestionnaire.id,
                });
                dispatch({
                  type: 'ITEM_WITH_QUESTIONARY_MODIFIED',
                  itemWithQuestionary: submitProposalStatusQuestionnaire,
                });
                dispatch({
                  type: 'ITEM_WITH_QUESTIONARY_SUBMITTED',
                  itemWithQuestionary: submitProposalStatusQuestionnaire,
                });
              },
              {
                title: 'Submit questionnaire?',
                description:
                  'Everyone with your role shares this answer. It cannot be changed after it is submitted.',
              }
            )()
          }
          disabled={isSubmitted || !statusQuestionnaire.canEdit}
          data-cy="submit-status-questionnaire-button"
        >
          {isSubmitted ? '✔ Submitted' : 'Submit'}
        </NavigButton>
      </NavigationFragment>
    </>
  );
}

export default withConfirm(StatusQuestionnaireReview);
