import { Query, Ctx, Resolver, Arg, Int } from 'type-graphql';

import { ResolverContext } from '../../context';
import { Fap } from '../types/Fap';
import { FapProposal } from '../types/FapProposal';
import { FapReviewer } from '../types/FapReviewers';
import { ReviewVisibility } from '../types/ReviewVisibility';

@Resolver()
export class FapQuery {
  @Query(() => Fap, { nullable: true })
  async fap(
    @Arg('id', () => Int) id: number,
    @Ctx() context: ResolverContext
  ): Promise<Fap | null> {
    return context.queries.fap.get(context.user, id);
  }

  @Query(() => [FapReviewer], { nullable: true })
  async fapMembers(
    @Arg('fapId', () => Int) fapId: number,
    @Ctx() context: ResolverContext
  ): Promise<FapReviewer[] | null> {
    return context.queries.fap.getMembers(context.user, fapId);
  }

  @Query(() => [FapReviewer], { nullable: true })
  async fapReviewers(
    @Arg('fapId', () => Int) fapId: number,
    @Ctx() context: ResolverContext
  ): Promise<FapReviewer[] | null> {
    return context.queries.fap.getReviewers(context.user, fapId);
  }

  @Query(() => [FapProposal], { nullable: true })
  async fapProposals(
    @Arg('fapId', () => Int) fapId: number,
    @Arg('callId', () => Int, { nullable: true }) callId: number | null,
    @Arg('instrumentId', () => Int, { nullable: true })
    instrumentId: number | null,
    // NOTE: "legacy" here means "past" proposals (from calls whose FAP review
    // has ended), not legacy software. Internally this is called "past"; the
    // argument name is kept as "legacy" to avoid a breaking API change.
    @Arg('legacy', () => Boolean, {
      nullable: true,
      description:
        'When true, returns past FAP proposals (from calls whose FAP review has ended). Named "legacy" for backwards compatibility; unrelated to legacy software.',
    })
    legacy: boolean,
    @Ctx() context: ResolverContext
  ): Promise<FapProposal[] | null> {
    return context.queries.fap.getFapProposals(context.user, {
      fapId,
      callId,
      instrumentId,
      past: legacy,
    });
  }

  @Query(() => FapProposal, { nullable: true })
  async fapProposal(
    @Arg('fapId', () => Int) fapId: number,
    @Arg('proposalPk', () => Int) proposalPk: number,
    @Ctx() context: ResolverContext
  ): Promise<FapProposal | null> {
    return context.queries.fap.getFapProposal(context.user, {
      fapId,
      proposalPk,
    });
  }

  @Query(() => [FapProposal], { nullable: true })
  async fapProposalsByInstrument(
    @Arg('fapId', () => Int) fapId: number,
    @Arg('instrumentId', () => Int) instrumentId: number,
    @Arg('callId', () => Int) callId: number,
    @Ctx() context: ResolverContext
  ): Promise<FapProposal[] | null> {
    return context.queries.fap.getFapProposalsByInstrument(context.user, {
      instrumentId,
      callId,
      fapId,
    });
  }

  @Query(() => [ReviewVisibility], { nullable: true })
  async fapReviewVisibilityOptions(
    @Ctx() context: ResolverContext
  ): Promise<ReviewVisibility[] | null> {
    return context.queries.fap.getFapReviewVisibilityOptions(context.user);
  }
}
