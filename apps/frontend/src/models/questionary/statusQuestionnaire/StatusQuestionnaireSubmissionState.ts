import { immerable } from 'immer';

import { Questionary, TemplateGroupId } from 'generated/sdk';

import { StatusQuestionnaireWithQuestionary } from './StatusQuestionnaireWithQuestionary';
import { QuestionarySubmissionState } from '../QuestionarySubmissionState';

export class StatusQuestionnaireSubmissionState extends QuestionarySubmissionState {
  [immerable] = true;
  constructor(public statusQuestionnaire: StatusQuestionnaireWithQuestionary) {
    super(TemplateGroupId.STATUS_QUESTIONNAIRE, statusQuestionnaire);
    this.stepIndex = this.getInitialStepIndex();
  }

  getItemId(): number {
    return this.statusQuestionnaire.id;
  }

  get itemWithQuestionary() {
    return this.statusQuestionnaire;
  }

  set itemWithQuestionary(item: { questionary: Questionary }) {
    this.statusQuestionnaire = { ...this.statusQuestionnaire, ...item };
  }
}
