import { QuestionaryWizardStep } from 'components/questionary/DefaultWizardStepFactory';

export class PostAwardQuestionaryWizardStep extends QuestionaryWizardStep {
  isItemWithQuestionaryEditable(): boolean {
    // Post award answers stay editable; the backend decides who may save them
    return true;
  }
}
