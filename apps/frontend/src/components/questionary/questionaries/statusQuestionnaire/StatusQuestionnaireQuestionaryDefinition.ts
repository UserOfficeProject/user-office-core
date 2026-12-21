import { DefaultReviewWizardStep } from 'components/questionary/DefaultReviewWizardStep';
import { DefaultStepDisplayElementFactory } from 'components/questionary/DefaultStepDisplayElementFactory';
import { DefaultWizardStepFactory } from 'components/questionary/DefaultWizardStepFactory';
import StatusQuestionnaireReview from 'components/statusQuestionnaire/StatusQuestionnaireReview';
import { Sdk, TemplateGroupId } from 'generated/sdk';
import { ItemWithQuestionary } from 'models/questionary/QuestionarySubmissionState';
import { StatusQuestionnaireSubmissionState } from 'models/questionary/statusQuestionnaire/StatusQuestionnaireSubmissionState';

import { StatusQuestionnaireWizardStep } from './StatusQuestionnaireWizardStep';
import { QuestionaryDefinition } from '../../QuestionaryRegistry';

export const statusQuestionnaireQuestionaryDefinition: QuestionaryDefinition = {
  groupId: TemplateGroupId.STATUS_QUESTIONNAIRE,

  displayElementFactory: new DefaultStepDisplayElementFactory(
    StatusQuestionnaireReview
  ),

  wizardStepFactory: new DefaultWizardStepFactory(
    StatusQuestionnaireWizardStep,
    new DefaultReviewWizardStep(
      (state) =>
        (state as StatusQuestionnaireSubmissionState).statusQuestionnaire
          .submitted
    )
  ),

  getItemWithQuestionary(
    api: Sdk,
    id: number
  ): Promise<ItemWithQuestionary | null> {
    return api
      .getProposalStatusQuestionnaire({ id })
      .then(({ proposalStatusQuestionnaire }) => proposalStatusQuestionnaire);
  },
};
