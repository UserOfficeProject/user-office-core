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

    // The FAP assignment below is only authorized for user officers, which is
    // enforced by the instrument assignment above. Do not run it (or mask the
    // original error) when that assignment failed.
    if (isRejection(res)) {
      return res;
    }

    const selectedFapInstruments = (args.fapInstruments ?? []).filter(
      (fapInstrument) => fapInstrument.fapId
    );

    if (selectedFapInstruments.length) {
      const fapResult =
        await context.mutations.fap.assignProposalsToFapsInternal(
          context.user,
          {
            proposalPks: args.proposalPks,
            fapInstruments: selectedFapInstruments,
          }
        );

      if (isRejection(fapResult)) {
        return fapResult;
      }
    }

    return isRejection(res) ? res : true;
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
