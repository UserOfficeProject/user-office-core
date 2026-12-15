import { Query, Ctx, Arg, Resolver } from 'type-graphql';

import { ResolverContext } from '../../context';

@Resolver()
export class MandatoryTrainingQuery {
  @Query(() => Date, { nullable: true })
  validCertificateDate(
    @Ctx() context: ResolverContext,
    @Arg('oidcSub', () => String) oidcSub: string
  ) {
    return context.queries.user.getValidCertificateDate(context.user, oidcSub);
  }
}
