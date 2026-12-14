import {
  Args,
  ArgsType,
  Ctx,
  Field,
  Mutation,
  Resolver,
  Int,
} from 'type-graphql';

import { ResolverContext } from '../../context';
import { isRejection } from '../../models/Rejection';
import { FapInstrument } from '../types/ProposalView';

@ArgsType()
export class AssignProposalsToInstrumentsArgs {
  @Field(() => [Int])
  public proposalPks: number[];

  @Field(() => [Int])
  public instrumentIds: number[];

  // Optional explicit FAP per instrument. When provided, the given FAP wins
  // over the FAP auto-assigned from the call's instrument mapping.
  @Field(() => [FapInstrument], { nullable: true })
  public fapInstruments?: FapInstrument[];
}

@ArgsType()
export class RemoveProposalsFromInstrumentArgs {
  @Field(() => [Int])
  public proposalPks: number[];
}

@Resolver()
export class AssignProposalsToInstrumentsMutation {
  @Mutation(() => Boolean)
  async assignProposalsToInstruments(
    @Args() args: AssignProposalsToInstrumentsArgs,
    @Ctx() context: ResolverContext
  ) {
    const res = await context.mutations.instrument.assignProposalsToInstruments(
      context.user,
      args
    );

    if (isRejection(res)) {
      return res;
    }

    const proposalsFaps = await context.queries.fap.getProposalsFaps(
      context.user,
      args.proposalPks
    );

    await context.mutations.fap.assignProposalsToFapUsingCallInstrument(
      context.user,
      {
        instrumentIds: args.instrumentIds,
        proposalPks: args.proposalPks.filter(
          (proposalPk) =>
            !proposalsFaps.find((ps) => ps.proposalPk === proposalPk)
        ),
      }
    );

    const fapInstruments = args.fapInstruments || [];

    // Instruments the user picked a FAP for.
    const selectedFapInstruments = fapInstruments.filter(
      (fapInstrument) => fapInstrument.fapId
    );

    if (selectedFapInstruments.length) {
      // NOTE: Instruments left on default are not in selectedFapInstruments and
      // must keep the FAP they already have, so only replace what was requested.
      const fapResult =
        await context.mutations.fap.assignProposalsToFapsInternal(
          context.user,
          {
            proposalPks: args.proposalPks,
            fapInstruments: selectedFapInstruments,
          },
          true
        );

      if (isRejection(fapResult)) {
        return fapResult;
      }
    }

    // Instruments the user explicitly set to no FAP. Only those assignments are
    // removed, the instruments left on default keep their FAP.
    const clearedInstrumentIds = fapInstruments
      .filter(
        (fapInstrument) => !fapInstrument.fapId && fapInstrument.instrumentId
      )
      .map((fapInstrument) => fapInstrument.instrumentId as number);

    if (clearedInstrumentIds.length) {
      const removeResult =
        await context.mutations.fap.removeProposalsFromFapsInternal(
          context.user,
          {
            proposalPks: args.proposalPks,
            fapIds: [],
            instrumentIds: clearedInstrumentIds,
          }
        );

      if (isRejection(removeResult)) {
        return removeResult;
      }
    }

    return true;
  }

  @Mutation(() => Boolean)
  async removeProposalsFromInstrument(
    @Args() args: RemoveProposalsFromInstrumentArgs,
    @Ctx() context: ResolverContext
  ) {
    return context.mutations.instrument.removeProposalsFromInstrument(
      context.user,
      args
    );
  }

  @Mutation(() => Boolean)
  async assignTechniqueProposalsToInstruments(
    @Args() args: AssignProposalsToInstrumentsArgs,
    @Ctx() context: ResolverContext
  ) {
    const res =
      await context.mutations.instrument.assignTechniqueProposalsToInstruments(
        context.user,
        args
      );

    return isRejection(res) ? res : true;
  }
}
