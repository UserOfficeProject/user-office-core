import { Query, Ctx, Arg, Resolver, Int } from 'type-graphql';

import { ResolverContext } from '../../context';

@Resolver()
export class MandatoryTrainingQuery {
  @Query(() => Date, { nullable: true })
  getTrainingValidUntil(
    @Ctx() context: ResolverContext,
    @Arg('userId', () => Int) userId: number,
    @Arg('trainingType', () => String) trainingType: string
  ) {
    return context.queries.user.getTrainingValidUntil(
      context.user,
      userId,
      trainingType
    );
  }
}
