import { Query, Ctx, Arg, Resolver } from 'type-graphql';

import { ResolverContext } from '../../context';

@Resolver()
export class MandatoryTrainingQuery {
  @Query(() => Boolean, { nullable: true })
  hasUserPassedMandatoryTraining(
    @Ctx() context: ResolverContext,
    @Arg('oidcSub', () => String) oidcSub: string
  ) {
    return context.queries.user.getHasUserPassedMandatoryTraining(
      context.user,
      oidcSub
    );
  }
}
