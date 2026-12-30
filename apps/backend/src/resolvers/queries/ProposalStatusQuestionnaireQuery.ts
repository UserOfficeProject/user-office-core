import { Arg, Ctx, Int, Query, Resolver } from 'type-graphql';

import { ResolverContext } from '../../context';
import { ProposalStatusQuestionnaire } from '../types/ProposalStatusQuestionnaire';

@Resolver()
export class ProposalStatusQuestionnaireQuery {
  @Query(() => ProposalStatusQuestionnaire, { nullable: true })
  proposalStatusQuestionnaire(
    @Arg('id', () => Int) id: number,
    @Ctx() context: ResolverContext
  ) {
    return context.queries.proposalStatusQuestionnaire.getStatusQuestionnaire(
      context.user,
      id
    );
  }
}
