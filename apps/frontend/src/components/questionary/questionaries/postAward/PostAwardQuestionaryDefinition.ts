import { Sdk, TemplateGroupId } from 'generated/sdk';
import { hasPostAwardQuestionary } from 'models/questionary/postAward/PostAwardProposalWithQuestionary';
import { ItemWithQuestionary } from 'models/questionary/QuestionarySubmissionState';

import { PostAwardStepDisplayElementFactory } from './PostAwardStepDisplayElementFactory';
import { PostAwardWizardStepFactory } from './PostAwardWizardStepFactory';
import { QuestionaryDefinition } from '../../QuestionaryRegistry';

export const postAwardQuestionaryDefinition: QuestionaryDefinition = {
  groupId: TemplateGroupId.POST_AWARD,
  displayElementFactory: new PostAwardStepDisplayElementFactory(),
  wizardStepFactory: new PostAwardWizardStepFactory(),
  getItemWithQuestionary(
    api: Sdk,
    proposalPk: number
  ): Promise<ItemWithQuestionary | null> {
    return api
      .getPostAwardProposal({ primaryKey: proposalPk })
      .then(({ proposal }) =>
        hasPostAwardQuestionary(proposal) ? proposal : null
      );
  },
};
