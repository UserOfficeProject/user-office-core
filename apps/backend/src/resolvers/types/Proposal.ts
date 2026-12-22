import {
  Arg,
  Ctx,
  Directive,
  Field,
  FieldResolver,
  Int,
  ObjectType,
  Resolver,
  Root,
} from 'type-graphql';

import { BasicUserDetails } from './BasicUserDetails';
import { Call } from './Call';
import { Experiment } from './Experiment';
import { Fap } from './Fap';
import { FapMeetingDecision } from './FapMeetingDecision';
import { GenericTemplate } from './GenericTemplate';
import { InstrumentWithManagementTime } from './Instrument';
import { Invite } from './Invite';
import { ProposalAttachments } from './ProposalAttachments';
import { ProposalStatusQuestionnaire } from './ProposalStatusQuestionnaire';
import { ProposalStatusReview } from './ProposalStatusReview';
import { Questionary } from './Questionary';
import { Review } from './Review';
import { Sample } from './Sample';
import { Status } from './Status';
import { TechnicalReview } from './TechnicalReview';
import { Technique } from './Technique';
import { Visit } from './Visit';
import { ResolverContext } from '../../context';
import {
  Proposal as ProposalOrigin,
  InvitedProposal as InvitedProposalOrigin,
  ProposalEndStatus,
  ProposalPublicStatus,
} from '../../models/Proposal';
import { isRejection } from '../../models/Rejection';
import { TemplateCategoryId } from '../../models/Template';

const statusMap = new Map<ProposalEndStatus, ProposalPublicStatus>();
statusMap.set(ProposalEndStatus.ACCEPTED, ProposalPublicStatus.accepted);
statusMap.set(ProposalEndStatus.REJECTED, ProposalPublicStatus.rejected);
statusMap.set(ProposalEndStatus.RESERVED, ProposalPublicStatus.reserved);

@ObjectType()
@Directive('@key(fields: "primaryKey")')
export class Proposal implements Partial<ProposalOrigin> {
  @Field(() => Int)
  public primaryKey: number;

  @Field(() => String)
  public title: string;

  @Field(() => String)
  public abstract: string;

  @Field(() => Int)
  public workflowStatusId: number;

  @Field(() => Date)
  public created: Date;

  @Field(() => Date)
  public updated: Date;

  @Field(() => String)
  public proposalId: string;

  @Field(() => ProposalEndStatus, { nullable: true })
  public finalStatus?: ProposalEndStatus;

  @Field(() => Int)
  public callId: number;

  @Field(() => Int)
  public questionaryId: number;

  @Field(() => String, { nullable: true })
  public commentForUser: string;

  @Field(() => String, { nullable: true })
  public commentForManagement?: string;

  @Field(() => Boolean)
  public notified: boolean;

  @Field(() => Boolean)
  public submitted: boolean;

  @Field(() => Boolean)
  public managementDecisionSubmitted: boolean;

  @Field(() => Int)
  public proposerId: number;

  @Field(() => Date, { nullable: true })
  public submittedDate?: Date | null;

  @Field(() => Int, { nullable: true })
  public experimentSequence?: number | null;

  @Field(() => String, { nullable: true })
  public fileId?: string | null;
}

@ObjectType()
export class InvitedProposal implements Partial<InvitedProposalOrigin> {
  @Field(() => String)
  public proposalId: string;

  @Field(() => String)
  public proposerName: string;

  @Field(() => String)
  public title: string;

  @Field(() => String)
  public abstract: string;
}

@Resolver(() => Proposal)
export class ProposalResolver {
  @FieldResolver(() => [ProposalStatusQuestionnaire], {
    description:
      'Status questionnaires on the proposal: all of them for user officers, otherwise those of your current role.',
  })
  async statusQuestionnaires(
    @Root() proposal: Proposal,
    @Ctx() context: ResolverContext
  ): Promise<ProposalStatusQuestionnaire[]> {
    return context.queries.proposalStatusQuestionnaire.getStatusQuestionnairesForProposal(
      context.user,
      proposal.primaryKey
    );
  }

  @FieldResolver(() => [ProposalStatusReview], {
    description:
      'Progress of the reviews set on the current status: all of them for user officers, otherwise your own and the submitted ones you can read.',
  })
  async statusReviews(
    @Root() proposal: Proposal,
    @Ctx() context: ResolverContext
  ): Promise<ProposalStatusReview[]> {
    return context.queries.proposalStatusQuestionnaire.getStatusReviewsForProposal(
      context.user,
      proposal.primaryKey
    );
  }

  @FieldResolver(() => Int, {
    nullable: true,
    description:
      'Template of the questionnaire your current role answers in the current status, if any.',
  })
  async statusQuestionnaireTemplateId(
    @Root() proposal: Proposal,
    @Ctx() context: ResolverContext
  ): Promise<number | null> {
    const toAnswer =
      await context.queries.proposalStatusQuestionnaire.getStatusQuestionnaireToAnswer(
        context.user,
        proposal.primaryKey
      );

    return toAnswer?.templateId ?? null;
  }

  @FieldResolver(() => String, {
    nullable: true,
    description:
      'Name of the review your current role does in the current status, if any.',
  })
  async statusQuestionnaireName(
    @Root() proposal: Proposal,
    @Ctx() context: ResolverContext
  ): Promise<string | null> {
    const toAnswer =
      await context.queries.proposalStatusQuestionnaire.getStatusQuestionnaireToAnswer(
        context.user,
        proposal.primaryKey
      );

    return toAnswer?.questionnaireName ?? null;
  }

  @FieldResolver(() => [BasicUserDetails])
  async users(
    @Root() proposal: Proposal,
    @Ctx() context: ResolverContext
  ): Promise<BasicUserDetails[]> {
    const users = await context.queries.user.getProposers(
      context.user,
      proposal.primaryKey
    );

    return isRejection(users) ? [] : users;
  }

  @FieldResolver(() => [Invite])
  async coProposerInvites(
    @Root() proposal: Proposal,
    @Ctx() context: ResolverContext
  ): Promise<Invite[] | null> {
    const invites = await context.queries.invite.getCoProposerInvites(
      context.user,
      proposal.primaryKey
    );

    return invites;
  }

  @FieldResolver(() => [Invite])
  async dataAccessInvites(
    @Root() proposal: Proposal,
    @Ctx() context: ResolverContext
  ): Promise<Invite[] | null> {
    const invites = await context.queries.invite.getDataAccessInvites(
      context.user,
      proposal.primaryKey
    );

    return invites;
  }

  @FieldResolver(() => BasicUserDetails, { nullable: true })
  async proposer(
    @Root() proposal: Proposal,
    @Ctx() context: ResolverContext
  ): Promise<BasicUserDetails | null> {
    return await context.queries.user.getBasic(
      context.user,
      proposal.proposerId
    );
  }

  @FieldResolver(() => Status, { nullable: true })
  async status(
    @Root() proposal: Proposal,
    @Ctx() context: ResolverContext
  ): Promise<Status | null> {
    return await context.queries.status.dataSource.getStatusByWorkflowStatusId(
      proposal.workflowStatusId
    );
  }

  @FieldResolver(() => String)
  async statusId(
    @Root() proposal: Proposal,
    @Ctx() context: ResolverContext
  ): Promise<string | null> {
    const status =
      await context.queries.status.dataSource.getStatusByWorkflowStatusId(
        proposal.workflowStatusId
      );

    return status!.id;
  }

  @FieldResolver(() => ProposalPublicStatus)
  async publicStatus(
    @Root() proposal: ProposalOrigin
  ): Promise<ProposalPublicStatus> {
    return proposal.submitted
      ? statusMap.get(proposal.finalStatus) || ProposalPublicStatus.submitted
      : ProposalPublicStatus.draft;
  }

  @FieldResolver(() => [Review], { nullable: true })
  async reviews(
    @Root() proposal: Proposal,
    @Ctx() context: ResolverContext,
    @Arg('fapId', () => Int, { nullable: true }) fapId?: number
  ): Promise<Review[] | null> {
    return await context.queries.review.reviewsForProposal(context.user, {
      proposalPk: proposal.primaryKey,
      fapId: fapId,
    });
  }

  @FieldResolver(() => [TechnicalReview])
  async technicalReviews(
    @Root() proposal: Proposal,
    @Ctx() context: ResolverContext
  ): Promise<TechnicalReview[]> {
    return await context.queries.technicalReview.reviewsForProposal(
      context.user,
      proposal.primaryKey
    );
  }

  @FieldResolver(() => [InstrumentWithManagementTime], {
    nullable: 'itemsAndList',
  })
  async instruments(
    @Root() proposal: Proposal,
    @Ctx() context: ResolverContext
  ): Promise<InstrumentWithManagementTime[]> {
    return await context.queries.instrument.getInstrumentsByProposalPk(
      context.user,
      proposal.primaryKey
    );
  }

  @FieldResolver(() => [Technique], {
    nullable: 'itemsAndList',
  })
  async techniques(
    @Root() proposal: Proposal,
    @Ctx() context: ResolverContext
  ): Promise<Technique[]> {
    return await context.queries.technique.getTechniquesByProposalPk(
      context.user,
      proposal.primaryKey
    );
  }

  @FieldResolver(() => [Fap], { nullable: true })
  async faps(
    @Root() proposal: Proposal,
    @Ctx() context: ResolverContext
  ): Promise<Fap[] | null> {
    return await context.queries.fap.getFapsByProposalPk(
      context.user,
      proposal.primaryKey
    );
  }

  @FieldResolver(() => Call, { nullable: true })
  async call(
    @Root() proposal: Proposal,
    @Ctx() context: ResolverContext
  ): Promise<Call | null> {
    return await context.queries.call.dataSource.getCall(proposal.callId);
  }

  @FieldResolver(() => Questionary)
  async questionary(
    @Root() proposal: Proposal,
    @Ctx() context: ResolverContext
  ): Promise<Questionary> {
    return context.queries.questionary.getQuestionaryOrDefault(
      context.user,
      proposal.questionaryId,
      TemplateCategoryId.PROPOSAL_QUESTIONARY
    );
  }

  @FieldResolver(() => [FapMeetingDecision], { nullable: true })
  async fapMeetingDecisions(
    @Root() proposal: Proposal,
    @Ctx() context: ResolverContext,
    @Arg('fapId', () => Int, { nullable: true }) fapId?: number
  ): Promise<FapMeetingDecision[]> {
    return await context.queries.fap.getProposalFapMeetingDecisions(
      context.user,
      { proposalPk: proposal.primaryKey, fapId: fapId }
    );
  }

  @FieldResolver(() => [Sample], { nullable: true })
  async samples(
    @Root() proposal: Proposal,
    @Ctx() context: ResolverContext
  ): Promise<Sample[] | null> {
    return await context.queries.sample.getSamples(context.user, {
      filter: { proposalPk: proposal.primaryKey },
    });
  }

  @FieldResolver(() => [GenericTemplate], { nullable: true })
  async genericTemplates(
    @Root() proposal: Proposal,
    @Ctx() context: ResolverContext
  ): Promise<GenericTemplate[] | null> {
    return await context.queries.genericTemplate.getGenericTemplates(
      context.user,
      {
        filter: { proposalPk: proposal.primaryKey },
      }
    );
  }

  @FieldResolver(() => [Visit], { nullable: true })
  async visits(
    @Root() proposal: Proposal,
    @Ctx() context: ResolverContext
  ): Promise<Visit[] | null> {
    return await context.queries.visit.getMyVisits(context.user, {
      proposalPk: proposal.primaryKey,
    });
  }

  @FieldResolver(() => [Experiment], { nullable: true })
  async experiments(
    @Root() proposal: Proposal,
    @Ctx() context: ResolverContext
  ): Promise<Experiment[] | null> {
    return await context.queries.proposal.getExperimentsByProposalPk(
      context.user,
      proposal.primaryKey
    );
  }

  @FieldResolver(() => ProposalAttachments, { nullable: true })
  async attachments(@Root() proposal: Proposal, @Ctx() ctx: ResolverContext) {
    return ctx.queries.questionary.getProposalAttachments(
      ctx.user,
      proposal.primaryKey
    );
  }

  @FieldResolver(() => [BasicUserDetails], { nullable: true })
  async dataAccessUsers(
    @Root() proposal: Proposal,
    @Ctx() context: ResolverContext
  ): Promise<BasicUserDetails[]> {
    return await context.queries.dataAccessUsers.findByProposalPk(
      context.user,
      proposal.primaryKey
    );
  }
}

export async function resolveProposalReference(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ...params: any
): Promise<Proposal> {
  // the order of the parameters and types are messed up,
  // it should be source, args, context, resolveInfo
  // but instead we get source, context and resolveInfo
  // this was the easies way to make the compiler happy and use real types
  const [reference, ctx]: [Pick<Proposal, 'primaryKey'>, ResolverContext] =
    params;

  // dataSource.get can be null, even with non-null operator the compiler complains
  return (await (ctx.queries.proposal.byRef(
    ctx.user,
    reference.primaryKey
  ) as unknown)) as Proposal;
}
