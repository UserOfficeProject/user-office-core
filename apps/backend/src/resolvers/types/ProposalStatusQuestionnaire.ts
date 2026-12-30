import {
  Ctx,
  Field,
  FieldResolver,
  Int,
  ObjectType,
  Resolver,
  Root,
} from 'type-graphql';

import { Questionary } from './Questionary';
import { ResolverContext } from '../../context';
import { ProposalStatusQuestionnaire as ProposalStatusQuestionnaireOrigin } from '../../models/ProposalStatusQuestionnaire';

@ObjectType()
export class ProposalStatusQuestionnaire
  implements Partial<ProposalStatusQuestionnaireOrigin>
{
  @Field(() => Int)
  public id: number;

  @Field(() => Int)
  public proposalPk: number;

  @Field(() => Int)
  public workflowStatusId: number;

  @Field(() => Int)
  public roleId: number;

  @Field(() => Int)
  public questionaryId: number;

  @Field(() => Boolean)
  public submitted: boolean;

  @Field(() => Int, { nullable: true })
  public submittedBy: number | null;

  @Field(() => Date, { nullable: true })
  public submittedAt: Date | null;

  @Field(() => Date)
  public createdAt: Date;
}

@Resolver(() => ProposalStatusQuestionnaire)
export class ProposalStatusQuestionnaireResolver {
  @FieldResolver(() => Questionary)
  async questionary(
    @Root() questionnaire: ProposalStatusQuestionnaire,
    @Ctx() context: ResolverContext
  ): Promise<Questionary> {
    return context.queries.proposalStatusQuestionnaire.getQuestionary(
      questionnaire.questionaryId
    );
  }

  @FieldResolver(() => String, {
    nullable: true,
    description: 'Name of the review, set on the workflow status.',
  })
  async name(
    @Root() questionnaire: ProposalStatusQuestionnaire,
    @Ctx() context: ResolverContext
  ): Promise<string | null> {
    return context.queries.proposalStatusQuestionnaire.getStatusQuestionnaireName(
      questionnaire
    );
  }

  @FieldResolver(() => String, { nullable: true })
  async roleTitle(
    @Root() questionnaire: ProposalStatusQuestionnaire,
    @Ctx() context: ResolverContext
  ): Promise<string | null> {
    // Role titles are not sensitive; the questionnaire itself is already
    // limited to readers allowed to see it
    const roles = await context.queries.user.dataSource.getRoles();

    return (
      roles.find((role) => role.id === questionnaire.roleId)?.title ?? null
    );
  }

  @FieldResolver(() => String, { nullable: true })
  async statusName(
    @Root() questionnaire: ProposalStatusQuestionnaire,
    @Ctx() context: ResolverContext
  ): Promise<string | null> {
    const workflowStatus = await context.queries.workflow.getWorkflowStatus(
      context.user,
      questionnaire.workflowStatusId
    );

    if (!workflowStatus) {
      return null;
    }

    const status = await context.queries.status.getStatus(
      context.user,
      workflowStatus.statusId
    );

    return status?.name ?? null;
  }

  @FieldResolver(() => String, {
    nullable: true,
    description: 'Name of the person who submitted the review.',
  })
  async submittedByName(
    @Root() questionnaire: ProposalStatusQuestionnaire,
    @Ctx() context: ResolverContext
  ): Promise<string | null> {
    return context.queries.proposalStatusQuestionnaire.getSubmittedByName(
      context.user,
      questionnaire
    );
  }

  @FieldResolver(() => Boolean, {
    description:
      'Whether the current user can still answer it: not submitted, and the proposal is still in the status.',
  })
  async canEdit(
    @Root() questionnaire: ProposalStatusQuestionnaire,
    @Ctx() context: ResolverContext
  ): Promise<boolean> {
    return context.queries.proposalStatusQuestionnaire.canEditStatusQuestionnaire(
      context.user,
      questionnaire
    );
  }
}
