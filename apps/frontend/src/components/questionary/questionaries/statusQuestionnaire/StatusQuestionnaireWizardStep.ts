import { QuestionaryWizardStep } from 'components/questionary/DefaultWizardStepFactory';
import { QuestionarySubmissionState } from 'models/questionary/QuestionarySubmissionState';
import { StatusQuestionnaireSubmissionState } from 'models/questionary/statusQuestionnaire/StatusQuestionnaireSubmissionState';

export class StatusQuestionnaireWizardStep extends QuestionaryWizardStep {
  isItemWithQuestionaryEditable(state: QuestionarySubmissionState): boolean {
    return (state as StatusQuestionnaireSubmissionState).statusQuestionnaire
      .canEdit;
  }
}
