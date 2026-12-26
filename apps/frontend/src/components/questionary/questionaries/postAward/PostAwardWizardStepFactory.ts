import { WizardStepFactory } from 'components/questionary/WizardStepFactory';
import { QuestionaryStep } from 'generated/sdk';
import { WizardStep } from 'models/questionary/QuestionarySubmissionState';

import { PostAwardQuestionaryWizardStep } from './PostAwardQuestionaryWizardStep';

/**
 * Post award has no submit step, so the wizard is just the questionary topics.
 */
export class PostAwardWizardStepFactory implements WizardStepFactory {
  getWizardSteps(questionarySteps: QuestionaryStep[]): WizardStep[] {
    return questionarySteps.map(
      (step, index) => new PostAwardQuestionaryWizardStep(step, index)
    );
  }
}
