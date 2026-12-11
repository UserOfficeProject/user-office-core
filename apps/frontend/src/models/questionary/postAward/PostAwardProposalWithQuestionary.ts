import { PostAwardProposalFragment } from 'generated/sdk';

/**
 * A proposal together with its post award questionary.
 * The questionary is aliased to `questionary` in the fragment so the
 * proposal can be used as an ItemWithQuestionary.
 */
export type PostAwardProposalWithQuestionary = PostAwardProposalFragment & {
  questionary: NonNullable<PostAwardProposalFragment['questionary']>;
};

export const hasPostAwardQuestionary = (
  proposal: PostAwardProposalFragment | null | undefined
): proposal is PostAwardProposalWithQuestionary => !!proposal?.questionary;
