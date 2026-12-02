import { Ctx, Query, Resolver } from 'type-graphql';

import { ResolverContext } from '../../context';

@Resolver()
export class OAuthAccessTokenQuery {
  @Query(() => String, { nullable: true })
  oauthAccessToken(@Ctx() context: ResolverContext) {
    return context.queries.user.getOAuthAccessToken(context.user);
  }
}
