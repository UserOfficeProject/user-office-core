import {
  Ctx,
  Field,
  FieldResolver,
  Int,
  ObjectType,
  Resolver,
  Root,
} from 'type-graphql';

import { ResolverContext } from '../../context';
import {
  ProposalStatusReview as ProposalStatusReviewOrigin,
  StatusReviewState,
} from '../../models/ProposalStatusReview';

@ObjectType()
export class ProposalStatusReview
  implements Partial<ProposalStatusReviewOrigin>
{
  @Field(() => Int)
  public proposalPk: number;

  @Field(() => Int)
  public workflowStatusId: number;

  @Field(() => Int)
  public roleId: number;

  @Field(() => String, {
    nullable: true,
    description: 'Name of the review, set on the workflow status.',
  })
  public name: string | null;

  @Field(() => StatusReviewState)
  public state: StatusReviewState;
}

@Resolver(() => ProposalStatusReview)
export class ProposalStatusReviewResolver {
  @FieldResolver(() => String, { nullable: true })
  async roleTitle(
    @Root() review: ProposalStatusReview,
    @Ctx() context: ResolverContext
  ): Promise<string | null> {
    const roles = await context.queries.user.dataSource.getRoles();

    return roles.find((role) => role.id === review.roleId)?.title ?? null;
  }
}
