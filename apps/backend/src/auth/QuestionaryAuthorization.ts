import { container, inject, injectable } from 'tsyringe';

import { Tokens } from '../config/Tokens';
import { QuestionaryDataSource } from '../datasources/QuestionaryDataSource';
import { TemplateDataSource } from '../datasources/TemplateDataSource';
import { TemplateGroupId } from '../models/Template';
import { UserJWT } from '../models/User';
import { ExperimentSafetyReviewQuestionaryAuthorizer } from './questionary/ExperimentSafetyReviewQuestionaryAuthorizer';
import { FapReviewQuestionaryAuthorizer } from './questionary/FapReviewQuestionaryAuthorizer';
import { FeedbackQuestionaryAuthorizer } from './questionary/FeedbackQuestionaryAuthorizer';
import { GenericTemplateQuestionaryAuthorizer } from './questionary/GenericTemplateQuestionaryAuthorizer';
import { ProposalEsiQuestionaryAuthorizer } from './questionary/ProposalEsiQuestionaryAuthorizer';
import { ProposalQuestionaryAuthorizer } from './questionary/ProposalQuestionaryAuthorizer';
import { SampleDeclarationQuestionaryAuthorizer } from './questionary/SampleDeclarationQuestionaryAuthorizer';
import { SampleEsiQuestionaryAuthorizer } from './questionary/SampleEsiQuestionaryAuthorizer';
import { ShipmentDeclarationQuestionaryAuthorizer } from './questionary/ShipmentDeclarationQuestionaryAuthorizer';
import { StatusQuestionnaireQuestionaryAuthorizer } from './questionary/StatusQuestionnaireQuestionaryAuthorizer';
import { TechnicalReviewQuestionaryAuthorizer } from './questionary/TechnicalReviewQuestionaryAuthorizer';
import { VisitQuestionaryAuthorizer } from './questionary/VisitQuestionaryAuthorizer';

export interface QuestionaryAuthorizer {
  hasReadRights(agent: UserJWT | null, questionaryId: number): Promise<boolean>;
  hasWriteRights(
    agent: UserJWT | null,
    questionaryId: number
  ): Promise<boolean>;
}

@injectable()
export class QuestionaryAuthorization {
  private authorizers = new Map<TemplateGroupId, QuestionaryAuthorizer>();
  // TODO obtain authorizer from QuestionaryDefinition
  constructor(
    @inject(Tokens.QuestionaryDataSource)
    private questionaryDataSource: QuestionaryDataSource,
    @inject(Tokens.TemplateDataSource)
    private templateDataSource: TemplateDataSource
  ) {
    this.authorizers.set(
      TemplateGroupId.PROPOSAL,
      container.resolve(ProposalQuestionaryAuthorizer)
    );
    this.authorizers.set(
      TemplateGroupId.FAP_REVIEW,
      container.resolve(FapReviewQuestionaryAuthorizer)
    );
    this.authorizers.set(
      TemplateGroupId.SAMPLE,
      container.resolve(SampleDeclarationQuestionaryAuthorizer)
    );
    this.authorizers.set(
      TemplateGroupId.SHIPMENT,
      container.resolve(ShipmentDeclarationQuestionaryAuthorizer)
    );
    this.authorizers.set(
      TemplateGroupId.VISIT_REGISTRATION,
      container.resolve(VisitQuestionaryAuthorizer)
    );
    this.authorizers.set(
      TemplateGroupId.PROPOSAL_ESI,
      container.resolve(ProposalEsiQuestionaryAuthorizer)
    );
    this.authorizers.set(
      TemplateGroupId.SAMPLE_ESI,
      container.resolve(SampleEsiQuestionaryAuthorizer)
    );
    this.authorizers.set(
      TemplateGroupId.GENERIC_TEMPLATE,
      container.resolve(GenericTemplateQuestionaryAuthorizer)
    );
    this.authorizers.set(
      TemplateGroupId.FEEDBACK,
      container.resolve(FeedbackQuestionaryAuthorizer)
    );
    this.authorizers.set(
      TemplateGroupId.TECHNICAL_REVIEW,
      container.resolve(TechnicalReviewQuestionaryAuthorizer)
    );
    this.authorizers.set(
      TemplateGroupId.EXPERIMENT_SAFETY_REVIEW,
      container.resolve(ExperimentSafetyReviewQuestionaryAuthorizer)
    );
    this.authorizers.set(
      TemplateGroupId.STATUS_QUESTIONNAIRE,
      container.resolve(StatusQuestionnaireQuestionaryAuthorizer)
    );
  }

  private async getTemplateGroupIdForQuestionary(questionaryId: number) {
    const templateId = (
      await this.questionaryDataSource.getQuestionary(questionaryId)
    )?.templateId;
    if (!templateId) return null;

    const groupId = (await this.templateDataSource.getTemplate(templateId))
      ?.groupId;
    if (!groupId) return null;

    return groupId;
  }

  private async getAuthorizer(questionaryId: number) {
    const categoryId =
      await this.getTemplateGroupIdForQuestionary(questionaryId);
    if (!categoryId) return null;

    return this.authorizers.get(categoryId);
  }

  async hasReadRights(agent: UserJWT | null, questionaryId: number) {
    return (
      (await this.getAuthorizer(questionaryId))?.hasReadRights(
        agent,
        questionaryId
      ) || false
    );
  }

  async hasWriteRights(agent: UserJWT | null, questionaryId: number) {
    return (
      (await this.getAuthorizer(questionaryId))?.hasWriteRights(
        agent,
        questionaryId
      ) || false
    );
  }
}
