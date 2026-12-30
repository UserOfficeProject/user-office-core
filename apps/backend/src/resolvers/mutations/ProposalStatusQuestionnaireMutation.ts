import { Arg, Ctx, Int, Mutation, Resolver } from 'type-graphql';

import { ResolverContext } from '../../context';
import { ProposalStatusQuestionnaire } from '../types/ProposalStatusQuestionnaire';

@Resolver()
export class ProposalStatusQuestionnaireMutation {
  @Mutation(() => ProposalStatusQuestionnaire, {
    description:
      'Opens the questionnaire that your current role answers for the proposal in its current status, creating it the first time.',
  })
  startProposalStatusQuestionnaire(
    @Arg('proposalPk', () => Int) proposalPk: number,
    @Ctx() context: ResolverContext
  ) {
    return context.mutations.proposalStatusQuestionnaire.startStatusQuestionnaire(
      context.user,
      proposalPk
    );
  }

  @Mutation(() => ProposalStatusQuestionnaire)
  submitProposalStatusQuestionnaire(
    @Arg('id', () => Int) id: number,
    @Ctx() context: ResolverContext
  ) {
    return context.mutations.proposalStatusQuestionnaire.submitStatusQuestionnaire(
      context.user,
      id
    );
  }
}
