import { Query, Ctx, Arg, Resolver, Int } from 'type-graphql';

import { ResolverContext } from '../../context';

@Resolver()
export class MandatoryTrainingQuery {
  @Query(() => Date, { nullable: true })
  validCertificateDate(
    @Ctx() context: ResolverContext,
    @Arg('userId', () => Int) userId: number
  ) {
    return context.queries.user.getValidCertificateDate(context.user, userId);
  }
}
