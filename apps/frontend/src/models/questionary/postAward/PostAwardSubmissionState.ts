import { immerable } from 'immer';

import { Questionary, TemplateGroupId } from 'generated/sdk';

import { PostAwardProposalWithQuestionary } from './PostAwardProposalWithQuestionary';
import { QuestionarySubmissionState } from '../QuestionarySubmissionState';

export class PostAwardSubmissionState extends QuestionarySubmissionState {
  [immerable] = true;
  constructor(
    public proposal: PostAwardProposalWithQuestionary,
    public isPreviewMode?: boolean
  ) {
    super(TemplateGroupId.POST_AWARD, proposal, isPreviewMode);
    this.stepIndex = this.getInitialStepIndex();
  }

  getItemId(): number {
    return this.proposal.primaryKey;
  }

  get itemWithQuestionary() {
    return this.proposal;
  }

  set itemWithQuestionary(item: { questionary: Questionary }) {
    this.proposal = { ...this.proposal, ...item };
  }
}
