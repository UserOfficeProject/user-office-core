import { logger } from '@user-office-software/duo-logger';
import { GraphQLError } from 'graphql';
import { container, inject, injectable } from 'tsyringe';

import { Tokens } from '../../config/Tokens';
import {
  Fap,
  FapAssignment,
  FapReviewer,
  FapProposal,
  FapProposalWithReviewGradesAndRanking,
  FapReviewVisibility,
  ReviewVisibility,
} from '../../models/Fap';
import { FapMeetingDecision } from '../../models/FapMeetingDecision';
import { ProposalEndStatus, ProposalPks } from '../../models/Proposal';
import { Review, ReviewStatus } from '../../models/Review';
import { Role, Roles } from '../../models/Role';
import { DataType } from '../../models/Template';
import { BasicUserDetails, UserRole } from '../../models/User';
import {
  UpdateMemberFapArgs,
  AssignReviewersToFapArgs,
  AssignChairOrSecretaryToFapInput,
} from '../../resolvers/mutations/AssignMembersToFapMutation';
import { RemoveProposalsFromFapsArgs } from '../../resolvers/mutations/AssignProposalsToFapsMutation';
import { SaveFapMeetingDecisionInput } from '../../resolvers/mutations/FapMeetingDecisionMutation';
import { FapsFilter } from '../../resolvers/queries/FapsQuery';
import { removeDuplicates } from '../../utils/helperFunctions';
import { CallDataSource } from '../CallDataSource';
import { FapDataSource } from '../FapDataSource';
import { UserDataSource } from '../UserDataSource';
import database from './database';
import {
  FapRecord,
  RoleRecord,
  FapProposalRecord,
  ReviewRecord,
  FapReviewerRecord,
  createFapObject,
  createFapAssignmentObject,
  createFapProposalObject,
  createFapReviewerObject,
  createFapMeetingDecisionObject,
  createRoleObject,
  RoleUserRecord,
  FapMeetingDecisionRecord,
  FapProposalWithReviewGradesAndRankingRecord,
  createReviewObject,
  UserRecord,
  createBasicUserObject,
  FapSecretariesRecord,
  FapChairsRecord,
  InstitutionRecord,
  AssignProposalsToFapsInput,
  CountryRecord,
  FapReviewsRecord,
  createFapReviewVisibilityObject,
  ReviewVisibilityRecord,
} from './records';
import { createConfig } from '../../models/questionTypes/QuestionRegistry';
import { FapReviewBasisConfig } from '../../resolvers/types/FieldConfig';

@injectable()
export default class PostgresFapDataSource implements FapDataSource {
  protected userDataSource: UserDataSource = container.resolve(
    Tokens.UserDataSource
  ) as UserDataSource;

  constructor(
    @inject(Tokens.CallDataSource) private callDataSource: CallDataSource
  ) {}

  async delete(id: number): Promise<Fap> {
    return database
      .where('faps.fap_id', id)
      .del()
      .from('faps')
      .returning('*')
      .then((fap: FapRecord[]) => {
        if (fap === undefined || fap.length !== 1) {
          throw new GraphQLError(`Could not delete fap with id:${id}`);
        }

        return createFapObject(fap[0]);
      });
  }
  async create(
    code: string,
    description: string,
    numberRatingsRequired: number,
    gradeGuide: string,
    customGradeGuide: boolean | null,
    active: boolean,
    reviewVisibility: number
  ) {
    return database
      .insert(
        {
          code: code,
          description: description,
          number_ratings_required: numberRatingsRequired,
          grade_guide: gradeGuide,
          custom_grade_guide: customGradeGuide,
          active: active,
          review_visibility: reviewVisibility,
        },
        ['*']
      )
      .from('faps')
      .then((resultSet: FapRecord[]) => createFapObject(resultSet[0]));
  }

  async update(
    id: number,
    code: string,
    description: string,
    numberRatingsRequired: number,
    gradeGuide: string,
    customGradeGuide: boolean,
    active: boolean,
    files: string | null,
    reviewVisibility: number
  ) {
    return database
      .update(
        {
          code,
          description,
          number_ratings_required: numberRatingsRequired,
          grade_guide: gradeGuide,
          custom_grade_guide: customGradeGuide,
          active,
          files,
          review_visibility: reviewVisibility,
        },
        ['*']
      )
      .from('faps')
      .where('fap_id', id)
      .then((records: FapRecord[]) => {
        if (records === undefined || !records.length) {
          throw new GraphQLError(`Fap not found ${id}`);
        }

        return createFapObject(records[0]);
      });
  }

  async getFap(id: number) {
    return database
      .select()
      .from('faps')
      .where('fap_id', id)
      .first()
      .then((fap: FapRecord) => {
        return fap ? createFapObject(fap) : null;
      })
      .then((fap) => (fap ? this.getSecretariesAndChairs(fap) : null));
  }

  async getUserFapsByRoleAndFapId(
    userId: number,
    role: Role,
    fapId?: number
  ): Promise<Fap[]> {
    const fapRecords = await database<FapRecord[]>('faps')
      .select<FapRecord[]>('faps.*')
      .leftJoin('fap_reviewers', 'fap_reviewers.fap_id', '=', 'faps.fap_id')
      .leftJoin('fap_secretaries', 'fap_secretaries.fap_id', '=', 'faps.fap_id')
      .leftJoin('fap_chairs', 'fap_chairs.fap_id', '=', 'faps.fap_id')
      .where((qb) => {
        if (fapId) {
          qb.where('faps.fap_id', fapId);
        }
        if (role.shortCode === Roles.FAP_CHAIR) {
          qb.where('fap_chairs.user_id', userId);
        } else if (role.shortCode === Roles.FAP_SECRETARY) {
          qb.where('fap_secretaries.user_id', userId);
        } else {
          qb.where('fap_reviewers.user_id', userId);
        }
      });

    return fapRecords.map(createFapObject);
  }

  async getFapsByCallId(callId: number): Promise<Fap[]> {
    return database
      .select('*')
      .from('faps as s')
      .join('call_has_faps as chs', {
        's.fap_id': 'chs.fap_id',
      })
      .where('chs.call_id', callId)
      .distinct('s.fap_id')
      .then((faps: FapRecord[]) => {
        return faps.map(createFapObject);
      })
      .then((faps) => {
        return Promise.all(faps.map(this.getSecretariesAndChairs));
      });
  }

  async getUserFaps(userId: number, role: Roles): Promise<Fap[]> {
    const qb = database<FapRecord>('faps').select<FapRecord[]>('faps.*');
    if (role === Roles.FAP_CHAIR) {
      qb.join('fap_chairs', 'fap_chairs.fap_id', '=', 'faps.fap_id').where(
        'fap_chairs.user_id',
        userId
      );
    } else if (role === Roles.FAP_SECRETARY) {
      qb.join(
        'fap_secretaries',
        'fap_secretaries.fap_id',
        '=',
        'faps.fap_id'
      ).where('fap_secretaries.user_id', userId);
    } else if (role === Roles.FAP_REVIEWER) {
      qb.join(
        'fap_reviewers',
        'fap_reviewers.fap_id',
        '=',
        'faps.fap_id'
      ).where('fap_reviewers.user_id', userId);
    } else {
      logger.logWarn('User tried to list its Faps but has invalid role', {
        userId,
        role,
      });

      return [];
    }

    const fapRecords = await qb;

    return Promise.all(
      fapRecords.map(createFapObject).map(this.getSecretariesAndChairs)
    );
  }

  async getFaps({
    active,
    callIds,
    filter,
    first,
    offset,
  }: FapsFilter): Promise<{ totalCount: number; faps: Fap[] }> {
    return database
      .select(['*', database.raw('count(*) OVER() AS full_count')])
      .from('faps')
      .orderBy('faps.fap_id', 'desc')
      .modify((query) => {
        if (filter) {
          query
            .where('code', 'ilike', `%${filter}%`)
            .orWhere('description', 'ilike', `%${filter}%`);
        }
        if (first) {
          query.limit(first);
        }
        if (offset) {
          query.offset(offset);
        }
        if (active !== undefined) {
          query.where('active', active);
        }
        if (callIds?.length) {
          query
            .leftJoin('call_has_faps as chs', 'chs.fap_id', 'faps.fap_id')
            .whereIn('chs.call_id', callIds);
        }
      })
      .then((allFaps: FapRecord[]) => {
        return Promise.all(
          allFaps.map(createFapObject).map(this.getSecretariesAndChairs)
        ).then((faps) => {
          return {
            totalCount: allFaps[0] ? allFaps[0].full_count : 0,
            faps: faps,
          };
        });
      });
  }

  async getFapProposalAssignments(
    fapId: number,
    proposalPk: number,
    reviewerId: number | null
  ): Promise<FapAssignment[]> {
    const fapAssignments: ReviewRecord[] = await database
      .from('fap_reviews')
      .where('fap_id', fapId)
      .andWhere('proposal_pk', proposalPk)
      .modify((query) => {
        if (reviewerId !== null) {
          query.andWhere('user_id', reviewerId);
        }
      });

    return fapAssignments.map((fapAssignment) =>
      createFapAssignmentObject(fapAssignment)
    );
  }

  async getAllFapProposalAssignments(
    proposalPk: number
  ): Promise<FapAssignment[]> {
    const fapAssignments: ReviewRecord[] = await database
      .from('fap_reviews')
      .where('proposal_pk', proposalPk);

    return fapAssignments.map((fapAssignment) =>
      createFapAssignmentObject(fapAssignment)
    );
  }

  async getFapProposals(filter: {
    fapId: number;
    callId?: number | null;
    instrumentId?: number | null;
  }): Promise<FapProposal[]> {
    // This query is fundamentally flawed, as it groups fap_proposals by proposal_pk.
    // One proposal can have multiple instruments and fap_proposal records.
    // This means instrument_id and fap_meeting_instrument_submitted are not useful,
    // as they potentially combine multiple separate values into one.
    const fapProposals: FapProposalRecord[] = await database
      .select(['fp.*'])
      .from('fap_proposals as fp')
      .modify((query) => {
        query
          .join('proposals as p', {
            'p.proposal_pk': 'fp.proposal_pk',
          })
          .join('workflow_has_statuses as whs', {
            'p.workflow_status_id': 'whs.workflow_status_id',
          })
          .join('statuses as s', {
            'whs.status_id': 's.status_id',
          })
          .where(function () {
            this.where('s.status_id', 'ilike', 'FAP_%');
          });

        if (filter.callId) {
          query.andWhere('fp.call_id', filter.callId);
        }
        if (filter.instrumentId) {
          query.andWhere('fp.instrument_id', filter.instrumentId);
        }
      })
      .where('fp.fap_id', filter.fapId)
      .distinctOn('fp.proposal_pk');

    return fapProposals.map((fapProposal) =>
      createFapProposalObject(fapProposal)
    );
  }

  async getLegacyFapProposals(filter: {
    fapId: number;
    callId?: number | null;
    instrumentId?: number | null;
  }): Promise<FapProposal[]> {
    const fapProposals: FapProposalRecord[] = await database
      .select(['fp.*'])
      .from('fap_proposals as fp')
      .modify((query) => {
        query
          .join('proposals as p', {
            'p.proposal_pk': 'fp.proposal_pk',
          })
          .join('workflow_has_statuses as whs', {
            'p.workflow_status_id': 'whs.workflow_status_id',
          })
          .join('statuses as s', {
            'whs.status_id': 's.status_id',
          })
          .join('call as c', {
            'p.call_id': 'c.call_id',
          })
          .where(function () {
            this.where('p.submitted', true);
            this.andWhere('c.call_fap_review_ended', true);
          });

        if (filter.callId) {
          query.andWhere('fp.call_id', filter.callId);
        }
        if (filter.instrumentId) {
          query.andWhere('fp.instrument_id', filter.instrumentId);
        }
      })
      .where('fp.fap_id', filter.fapId)
      .distinctOn('fp.proposal_pk');

    return fapProposals.map((fapProposal) =>
      createFapProposalObject(fapProposal)
    );
  }

  async getFapUsersByProposalPkAndCallId(
    proposalPk: number,
    callId: number
  ): Promise<BasicUserDetails[]> {
    const fapProposalReviewers: Array<
      UserRecord & InstitutionRecord & CountryRecord
    > = await database
      .select(['users.*', 'institutions.*', 'c.country'])
      .from('fap_reviews as fr')
      .join('fap_proposals as fp', {
        'fr.proposal_pk': 'fp.proposal_pk',
        'fr.fap_id': 'fp.fap_id',
      })
      .join('users', {
        'users.user_id': 'fr.user_id',
      })
      .join('institutions', {
        'users.institution_id': 'institutions.institution_id',
      })
      .leftJoin('countries as c', { 'institutions.country_id': 'c.country_id' })
      .where('fp.proposal_pk', proposalPk)
      .andWhere('fp.call_id', callId);

    return fapProposalReviewers.map((fapProposalReviewer) =>
      createBasicUserObject(fapProposalReviewer)
    );
  }

  async getFapProposalCount(fapId: number): Promise<number> {
    return database('fap_proposals as fp')
      .join('proposals as p', { 'p.proposal_pk': 'fp.proposal_pk' })
      .count('fp.fap_id')
      .where('fp.fap_id', fapId)
      .andWhere('p.submitted', true)
      .first()
      .then((result: { count?: string | undefined } | undefined) => {
        return parseInt(result?.count || '0');
      });
  }

  async getCurrentFapProposalCount(fapId: number): Promise<number> {
    const callFilter = {
      isFapReviewEnded: false,
    };

    const callIds = (await this.callDataSource.getCalls(callFilter)).map(
      (call) => call.id
    );

    return database('fap_proposals as fp')
      .join('proposals as p', { 'p.proposal_pk': 'fp.proposal_pk' })
      .count('fp.fap_id')
      .where('fp.fap_id', fapId)
      .whereIn('fp.call_id', callIds)
      .andWhere('p.submitted', true)
      .first()
      .then((result: { count?: string | undefined } | undefined) => {
        return parseInt(result?.count || '0');
      });
  }

  async getFapReviewerProposalCount(reviewerId: number): Promise<number> {
    return database('fap_reviews')
      .count('user_id')
      .where('user_id', reviewerId)
      .first()
      .then((result: { count?: string | undefined } | undefined) => {
        return parseInt(result?.count || '0');
      });
  }

  async getCurrentFapReviewerProposalCount(
    reviewerId: number,
    fapId: number
  ): Promise<number> {
    const callFilter = {
      isFapReviewEnded: false,
    };

    const callIds = (await this.callDataSource.getCalls(callFilter)).map(
      (call) => call.id
    );

    return await database
      .count('fr.user_id')
      .from('fap_reviews as fr')
      .join('fap_proposals as fp', {
        'fp.proposal_pk': 'fr.proposal_pk',
      })
      .whereIn('fp.call_id', callIds)
      .andWhere('fr.user_id', reviewerId)
      .andWhere('fr.fap_id', fapId)
      .groupBy('fr.user_id')
      .first()
      .then((result: { count?: string | undefined } | undefined) => {
        return parseInt(result?.count || '0');
      });
  }

  async getFapReviewsByCallAndStatus(
    callIds: number[],
    status: ReviewStatus
  ): Promise<Review[]> {
    const fapReviews: ReviewRecord[] = await database
      .select(['fr.*'])
      .from('fap_reviews as fr')
      .join('fap_proposals as fp', {
        'fp.proposal_pk': 'fr.proposal_pk',
      })
      .whereIn('fp.call_id', callIds)
      .andWhere('fr.status', status)
      .andWhere('fr.notification_email_sent', false);

    return fapReviews.map((fapReview) => createReviewObject(fapReview));
  }

  async setFapReviewNotificationEmailSent(
    reviewId: number,
    userId: number,
    proposalPk: number
  ): Promise<boolean> {
    return database
      .update(
        {
          notification_email_sent: true,
        },
        ['*']
      )
      .from('fap_reviews')
      .where('review_id', reviewId)
      .andWhere('user_id', userId)
      .andWhere('proposal_pk', proposalPk)
      .then((records: ReviewRecord[]) => {
        if (records === undefined || !records.length) {
          throw new GraphQLError(`Fap review not found ${reviewId}`);
        }

        return true;
      });
  }

  async getFapProposal(
    fapId: number,
    proposalPk: number,
    instrumentId?: number
  ): Promise<FapProposal | null> {
    const fapProposal: FapProposalRecord = await database
      .select(['fp.*'])
      .from('fap_proposals as fp')
      .join('proposals as p', {
        'p.proposal_pk': 'fp.proposal_pk',
      })
      .where('fp.fap_id', fapId)
      .andWhere('fp.proposal_pk', proposalPk)
      .modify((query) => {
        if (instrumentId) {
          query.andWhere('fp.instrument_id', instrumentId);
        }
      })
      .first();

    return fapProposal ? createFapProposalObject(fapProposal) : null;
  }

  async getFapProposalById(fapProposalId: number): Promise<FapProposal | null> {
    const fapProposal: FapProposalRecord | undefined = await database(
      'fap_proposals'
    )
      .where('fap_proposal_id', fapProposalId)
      .first();

    return fapProposal ? createFapProposalObject(fapProposal) : null;
  }

  async getFapProposalsByInstrument(
    instrumentId: number,
    callId: number,
    { fapId, proposalPk }: { fapId?: number; proposalPk?: number }
  ): Promise<FapProposal[]> {
    const fapProposals: FapProposalRecord[] = await database
      .select([
        'fp.fap_proposal_id',
        'fp.proposal_pk',
        'fp.fap_id',
        'fp.fap_meeting_instrument_submitted',
      ])
      .from('fap_proposals as fp')
      .join('proposals as p', {
        'p.proposal_pk': 'fp.proposal_pk',
        'p.call_id': callId,
      })
      .join('workflow_has_statuses as whs', {
        'p.workflow_status_id': 'whs.workflow_status_id',
      })
      .join('statuses as s', {
        'whs.status_id': 's.status_id',
      })
      .where('fp.instrument_id', instrumentId)
      .andWhere('p.submitted', true)
      .modify((query) => {
        if (fapId) {
          query.andWhere('fp.fap_id', fapId);
        }
      })
      .modify((query) => {
        if (proposalPk) {
          query.andWhere('fp.proposal_pk', proposalPk);
        }
      });

    return fapProposals.map((fapProposal) =>
      createFapProposalObject(fapProposal)
    );
  }

  async getMembers(fapId: number): Promise<FapReviewer[]> {
    const reviewerRecords: FapReviewerRecord[] = await database
      .from('fap_reviewers')
      .where('fap_id', fapId);

    const secretaryRecords: FapSecretariesRecord[] = await database
      .from('fap_secretaries')
      .where('fap_id', fapId);

    secretaryRecords.map((secretary) => {
      reviewerRecords.unshift({
        user_id: secretary.user_id,
        fap_id: fapId,
      });
    });

    const chairRecords: FapSecretariesRecord[] = await database
      .from('fap_chairs')
      .where('fap_id', fapId);

    chairRecords.map((chair) => {
      reviewerRecords.unshift({
        user_id: chair.user_id,
        fap_id: fapId,
      });
    });

    const fap = await this.getFap(fapId);

    if (!fap) {
      throw new GraphQLError(`Fap not found ${fapId}`);
    }

    return reviewerRecords.map(createFapReviewerObject);
  }

  async getReviewers(fapId: number): Promise<FapReviewer[]> {
    const reviewerRecords: FapReviewerRecord[] = await database
      .from('fap_reviewers')
      .where('fap_id', fapId);

    return reviewerRecords.map(createFapReviewerObject);
  }

  async getFapUserRole(userId: number, fapId: number): Promise<Role | null> {
    const fap = await this.getFap(fapId);
    const fapSecretaries = await database<FapSecretariesRecord>(
      'fap_secretaries'
    )
      .select('user_id')
      .where('fap_id', fapId);
    const fapChairs = await database<FapChairsRecord>('fap_chairs')
      .select('user_id')
      .where('fap_id', fapId);

    if (!fap) {
      throw new GraphQLError(`Fap not found ${fapId}`);
    }

    let shortCode: Roles;

    if (fapChairs.find((chair) => chair.user_id === userId)) {
      shortCode = Roles.FAP_CHAIR;
    } else if (
      fapSecretaries.find((secretary) => secretary.user_id === userId)
    ) {
      shortCode = Roles.FAP_SECRETARY;
    } else {
      shortCode = Roles.FAP_REVIEWER;
    }

    const roleRecord = await database<RoleRecord>('roles')
      .where('short_code', shortCode)
      .first();

    if (!roleRecord) {
      throw new GraphQLError(
        `Role with short code ${shortCode} does not exist`
      );
    }

    if (shortCode === Roles.FAP_REVIEWER) {
      const fapReviewerRecord = await database<FapReviewerRecord>(
        'fap_reviewers'
      )
        .select('*')
        .where('user_id', userId)
        .where('fap_id', fapId)
        .first();

      if (!fapReviewerRecord) {
        return null;
      }
    }

    return createRoleObject(roleRecord);
  }

  async getFapByProposalPk(proposalPk: number): Promise<Fap | null> {
    return database
      .select()
      .from('faps as s')
      .join('fap_proposals as fp', { 's.fap_id': 'fp.fap_id' })
      .where('fp.proposal_pk', proposalPk)
      .first()
      .then((fap: FapRecord) => {
        if (fap) {
          return this.getSecretariesAndChairs(createFapObject(fap));
        }

        return null;
      });
  }

  async getFapsByProposalPks(proposalPks: number[]): Promise<FapProposal[]> {
    const fapProposal: FapProposalRecord[] = await database
      .select('*')
      .from('fap_proposals')
      .whereIn('proposal_pk', proposalPks);

    return fapProposal.map((fapProposal) =>
      createFapProposalObject(fapProposal)
    );
  }

  async getFapsByProposalPk(proposalPk: number): Promise<Fap[]> {
    const faps: FapRecord[] = await database
      .select('*')
      .from('faps')
      .join('fap_proposals', 'fap_proposals.fap_id', '=', 'faps.fap_id')
      .where('proposal_pk', proposalPk);

    return faps.map((fap) => createFapObject(fap));
  }

  async assignChairOrSecretaryToFap(
    args: AssignChairOrSecretaryToFapInput
  ): Promise<Fap> {
    await database.transaction(async (trx) => {
      const isChairAssignment = args.roleId === UserRole.FAP_CHAIR;

      isChairAssignment
        ? await trx<FapChairsRecord>('fap_chairs').insert({
            user_id: args.userId,
            fap_id: args.fapId,
          })
        : await trx<FapSecretariesRecord>('fap_secretaries').insert({
            user_id: args.userId,
            fap_id: args.fapId,
          });

      const shortCode = isChairAssignment
        ? Roles.FAP_CHAIR
        : Roles.FAP_SECRETARY;
      const roleRecord = await trx<RoleRecord>('roles')
        .select('*')
        .where('short_code', shortCode)
        .first();

      if (!roleRecord) {
        throw new GraphQLError(
          `Could not find role with short code ${shortCode}`
        );
      }

      await trx<RoleUserRecord>('role_user')
        .insert({
          role_id: roleRecord.role_id,
          user_id: args.userId,
        })
        .onConflict(['role_id', 'user_id'])
        .ignore();
    });

    const fapUpdated = await this.getFap(args.fapId);

    if (fapUpdated) {
      return fapUpdated;
    }

    throw new GraphQLError(`Fap not found ${args.fapId}`);
  }

  async assignReviewersToFap(args: AssignReviewersToFapArgs): Promise<Fap> {
    await database<FapReviewerRecord>('fap_reviewers').insert(
      args.memberIds.map((userId) => ({
        fap_id: args.fapId,
        user_id: userId,
      }))
    );

    const fapUpdated = await this.getFap(args.fapId);

    if (fapUpdated) {
      return fapUpdated;
    }

    throw new GraphQLError(`Fap not found ${args.fapId}`);
  }

  async removeMemberFromFap(args: UpdateMemberFapArgs) {
    let table;

    switch (args.roleId) {
      case UserRole.FAP_CHAIR:
        table = 'fap_chairs';
        break;
      case UserRole.FAP_SECRETARY:
        table = 'fap_secretaries';
        break;
      default:
        table = 'fap_reviewers';
    }

    const updateResult = await database<FapReviewerRecord>(table)
      .where('fap_id', args.fapId)
      .where('user_id', args.memberId)
      .del();

    if (!updateResult) {
      throw new GraphQLError(
        `Failed to remove ${args.memberId} from ${table}, fap id ${args.fapId}`
      );
    }

    const fapUpdated = await this.getFap(args.fapId);

    if (fapUpdated) {
      return fapUpdated;
    }

    throw new GraphQLError(`Fap not found ${args.fapId}`);
  }

  async assignProposalsToFaps(dataToInsert: AssignProposalsToFapsInput[]) {
    const proposalPks = removeDuplicates(
      dataToInsert.map((data) => data.proposal_pk)
    );

    // De-duplicate the desired (proposal, FAP, instrument) triples.
    const desiredRows = new Map<string, AssignProposalsToFapsInput>();
    for (const data of dataToInsert) {
      desiredRows.set(
        `${data.proposal_pk}-${data.fap_id}-${data.instrument_id}`,
        data
      );
    }

    const fapProposals: FapProposalRecord[] = await database.transaction(
      async (trx) => {
        try {
          const existingRows: FapProposalRecord[] = await database(
            'fap_proposals'
          )
            .whereIn('proposal_pk', proposalPks)
            .transacting(trx);

          const existingKeys = new Set(
            existingRows.map(
              (row) => `${row.proposal_pk}-${row.fap_id}-${row.instrument_id}`
            )
          );

          // Only delete assignments that are no longer desired. Assignments
          // that remain in place keep their fap_proposal_id, so dependent
          // rows (FAP reviews, meeting decisions) are not wiped out.
          const fapProposalIdsToDelete = existingRows
            .filter(
              (row) =>
                !desiredRows.has(
                  `${row.proposal_pk}-${row.fap_id}-${row.instrument_id}`
                )
            )
            .map((row) => row.fap_proposal_id);

          if (fapProposalIdsToDelete.length) {
            await database('fap_proposals')
              .del()
              .whereIn('fap_proposal_id', fapProposalIdsToDelete)
              .transacting(trx);
          }

          const rowsToInsert = [...desiredRows.values()].filter(
            (data) =>
              !existingKeys.has(
                `${data.proposal_pk}-${data.fap_id}-${data.instrument_id}`
              )
          );

          if (rowsToInsert.length) {
            const insertedRows: FapProposalRecord[] = await database(
              'fap_proposals'
            )
              .insert(rowsToInsert)
              .returning(['*'])
              .transacting(trx);

            // Create a default meeting decision for every new assignment so
            // the proposal can be scored without a prior save.
            // rank_order is left NULL: it only gets a value when the
            // instrument is submitted and re-ranked, which also keeps the
            // table in live-preview mode until then.
            await database('fap_meeting_decisions')
              .insert(
                insertedRows.map((row) => ({
                  fap_proposal_id: row.fap_proposal_id,
                  proposal_pk: row.proposal_pk,
                  recommended_instrument_id: row.instrument_id,
                  fap_id: row.fap_id,
                  submitted: false,
                }))
              )
              .transacting(trx);
          }

          const finalRows: FapProposalRecord[] = await database('fap_proposals')
            .whereIn('proposal_pk', proposalPks)
            .transacting(trx);

          return await trx.commit(finalRows);
        } catch (error) {
          throw new GraphQLError(
            `Could not assign proposals ${proposalPks.toString()} to FAPs with ids: ${dataToInsert
              .map((data) => data.fap_id)
              .toString()}`
          );
        }
      }
    );

    const returnedProposalPks = removeDuplicates(
      fapProposals.map((fapProposal) => fapProposal.proposal_pk)
    );

    if (returnedProposalPks.length) {
      /**
       * NOTE: We need to return changed proposalPks because we listen to events and
       * we need to do some changes on proposals based on what is changed.
       */
      return new ProposalPks(returnedProposalPks);
    }

    throw new GraphQLError(
      `Could not assign proposals ${proposalPks.toString()} to FAPs with ids: ${dataToInsert
        .map((data) => data.fap_id)
        .toString()}`
    );
  }

  async removeProposalsFromFaps({
    proposalPks,
    fapIds,
  }: RemoveProposalsFromFapsArgs) {
    const fapProposalRecords = await database('fap_proposals')
      .whereIn('proposal_pk', proposalPks)
      .whereIn('fap_id', fapIds)
      .del()
      .returning<FapProposalRecord[]>('*');

    return fapProposalRecords.map((fpr) => createFapProposalObject(fpr));
  }

  async removeProposalsFromFapsByInstrument(
    proposalPk: number,
    instrumentIds: number[]
  ): Promise<FapProposal[]> {
    const fapProposalRecords = await database('fap_proposals')
      .where('proposal_pk', proposalPk)
      .whereIn('instrument_id', instrumentIds)
      .del()
      .returning('*');

    return fapProposalRecords.map((fpr) => createFapProposalObject(fpr));
  }

  async assignMembersToFapProposals(
    assignments: {
      proposalPk: number;
      memberId: number;
      fapProposalId: number;
      questionaryId: number;
      rank?: number;
    }[],
    fapId: number
  ) {
    const reviewRecord = await database<ReviewRecord>('fap_reviews').insert(
      assignments.map((assignment) => ({
        user_id: assignment.memberId,
        proposal_pk: assignment.proposalPk,
        status: ReviewStatus.DRAFT,
        fap_id: fapId,
        fap_proposal_id: assignment.fapProposalId,
        questionary_id: assignment.questionaryId,
        rank: assignment.rank || null,
      }))
    );

    if (!reviewRecord) {
      logger.logError(
        `Could not assign reviewer ags: '${JSON.stringify(assignments)}'`,
        {}
      );
      throw new GraphQLError('Could not assign reviewer');
    }

    const updatedFap = await this.getFap(fapId);

    if (updatedFap) {
      return updatedFap;
    }

    throw new GraphQLError(`Fap not found ${fapId}`);
  }

  async removeMemberFromFapProposal(
    proposalPk: number,
    fapId: number,
    memberId: number
  ) {
    const fapReview = await database('fap_reviews')
      .del()
      .where('fap_id', fapId)
      .andWhere('proposal_pk', proposalPk)
      .andWhere('user_id', memberId)
      .returning('*');

    if (!fapReview) {
      logger.logError(
        `Could not remove reviewer ags: '${JSON.stringify({ proposalPk, fapId, memberId })}'`,
        {}
      );

      throw new GraphQLError('Could not remove reviewer');
    }

    const fapUpdated = await this.getFap(fapId);

    if (fapUpdated) {
      return fapUpdated;
    }

    throw new GraphQLError(`Fap not found ${fapId}`);
  }

  async isChairOrSecretaryOfFap(
    userId: number,
    fapId: number
  ): Promise<boolean> {
    const record = await database<FapRecord>('faps')
      .select('*')
      .leftJoin('fap_secretaries', 'fap_secretaries.fap_id', '=', 'faps.fap_id')
      .leftJoin('fap_chairs', 'fap_chairs.fap_id', '=', 'faps.fap_id')
      .where('faps.fap_id', fapId)
      .where((qb) => {
        qb.where('fap_chairs.user_id', userId);
        qb.orWhere('fap_secretaries.user_id', userId);
      })
      .first();

    return record !== undefined;
  }

  async isChairOrSecretaryOfProposal(
    userId: number,
    proposalPk: number
  ): Promise<boolean> {
    const record = await database<FapRecord>('faps')
      .select<FapRecord>(['faps.*'])
      .join('fap_proposals', 'fap_proposals.fap_id', '=', 'faps.fap_id')
      .leftJoin('fap_secretaries', 'fap_secretaries.fap_id', '=', 'faps.fap_id')
      .leftJoin('fap_chairs', 'fap_chairs.fap_id', '=', 'faps.fap_id')
      .where('fap_proposals.proposal_pk', proposalPk)
      .where((qb) => {
        qb.where('fap_chairs.user_id', userId);
        qb.orWhere('fap_secretaries.user_id', userId);
      })
      .first();

    return record !== undefined;
  }

  async isSecretaryForFapProposal(
    userId: number,
    proposalPk: number
  ): Promise<boolean> {
    const record = await database<FapRecord>('faps')
      .select<FapRecord>(['faps.*'])
      .join('fap_proposals', 'fap_proposals.fap_id', '=', 'faps.fap_id')
      .leftJoin('fap_secretaries', 'fap_secretaries.fap_id', '=', 'faps.fap_id')
      .where('fap_proposals.proposal_pk', proposalPk)
      .where('fap_secretaries.user_id', userId)
      .first();

    return record !== undefined;
  }

  async saveFapMeetingDecision(
    saveFapMeetingDecisionInput: SaveFapMeetingDecisionInput,
    submittedBy?: number | null
  ): Promise<FapMeetingDecision> {
    const dataToUpsert: {
      proposal_pk: number;
      rank_order?: number | null;
      comment_for_management?: string | null;
      comment_for_user?: string | null;
      recommendation?: ProposalEndStatus;
      submitted?: boolean;
      submitted_by?: number | null;
      meeting_score?: string | null;
      recommended_instrument_id: number;
      fap_id: number;
      recommended_time_allocation?: number | null;
      fap_proposal_id: number;
    } = {
      proposal_pk: saveFapMeetingDecisionInput.proposalPk,
      recommended_instrument_id:
        saveFapMeetingDecisionInput.recommendedInstrumentId,
      fap_id: saveFapMeetingDecisionInput.fapId,
      recommended_time_allocation:
        saveFapMeetingDecisionInput.recommendedTimeAllocation,
      fap_proposal_id: saveFapMeetingDecisionInput.fapProposalId,
    };

    const updateQuery = [];

    if (submittedBy) {
      dataToUpsert.submitted_by = submittedBy;
      updateQuery.push('submitted_by = EXCLUDED.submitted_by');
    }
    // Optional fields use `!== undefined` (not truthiness) so that an
    // explicit null clears the column while an omitted field leaves the
    // existing value untouched.
    if (saveFapMeetingDecisionInput.rankOrder !== undefined) {
      dataToUpsert.rank_order = saveFapMeetingDecisionInput.rankOrder;
      updateQuery.push('rank_order = EXCLUDED.rank_order');
    }

    if (saveFapMeetingDecisionInput.commentForManagement !== undefined) {
      dataToUpsert.comment_for_management =
        saveFapMeetingDecisionInput.commentForManagement;
      updateQuery.push(
        'comment_for_management = EXCLUDED.comment_for_management'
      );
    }

    if (saveFapMeetingDecisionInput.commentForUser !== undefined) {
      dataToUpsert.comment_for_user =
        saveFapMeetingDecisionInput.commentForUser;
      updateQuery.push('comment_for_user = EXCLUDED.comment_for_user');
    }

    if (saveFapMeetingDecisionInput.recommendation !== undefined) {
      dataToUpsert.recommendation = saveFapMeetingDecisionInput.recommendation;
      updateQuery.push('recommendation = EXCLUDED.recommendation');
    }

    if (saveFapMeetingDecisionInput.submitted !== undefined) {
      dataToUpsert.submitted = saveFapMeetingDecisionInput.submitted;
      updateQuery.push('submitted = EXCLUDED.submitted');
    }

    if (saveFapMeetingDecisionInput.recommendedTimeAllocation !== undefined) {
      updateQuery.push(
        'recommended_time_allocation = EXCLUDED.recommended_time_allocation'
      );
    }

    if (saveFapMeetingDecisionInput.meetingScore !== undefined) {
      dataToUpsert.meeting_score = saveFapMeetingDecisionInput.meetingScore;
      updateQuery.push('meeting_score = EXCLUDED.meeting_score');
    }

    let fapMeetingDecisionRecord: FapMeetingDecisionRecord | undefined;

    if (updateQuery.length > 0) {
      [fapMeetingDecisionRecord] = (
        await database.raw(
          `? ON CONFLICT (fap_proposal_id)
          DO UPDATE SET
          ${updateQuery.join(',')}
          RETURNING *;`,
          [database('fap_meeting_decisions').insert(dataToUpsert)]
        )
      ).rows;
    } else {
      // Nothing to update: ensure the row exists, then load it
      await database('fap_meeting_decisions')
        .insert(dataToUpsert)
        .onConflict('fap_proposal_id')
        .ignore();

      fapMeetingDecisionRecord = await database('fap_meeting_decisions')
        .where('fap_proposal_id', dataToUpsert.fap_proposal_id)
        .first();
    }

    if (!fapMeetingDecisionRecord) {
      logger.logError('Could not update/insert fap meeting decision', {
        dataToUpsert,
      });

      throw new GraphQLError('Could not update/insert fap meeting decision');
    }

    return createFapMeetingDecisionObject(fapMeetingDecisionRecord);
  }

  async getAllFapMeetingDecisions(
    fapId: number
  ): Promise<FapMeetingDecision[]> {
    return database
      .select()
      .from('fap_meeting_decisions')
      .where('fap_id', fapId)
      .then((fapMeetingDecisionRecords: FapMeetingDecisionRecord[]) => {
        if (!fapMeetingDecisionRecords.length) {
          return [];
        }

        return fapMeetingDecisionRecords.map((fapMeetingDecisionRecord) =>
          createFapMeetingDecisionObject(fapMeetingDecisionRecord)
        );
      });
  }

  async getProposalsFapMeetingDecisions(
    proposalPks: number[],
    fapId?: number
  ): Promise<FapMeetingDecision[]> {
    return database
      .select()
      .from('fap_meeting_decisions')
      .whereIn('proposal_pk', proposalPks)
      .modify((query) => {
        if (fapId) {
          query.andWhere('fap_id', fapId);
        }
      })
      .then((fapMeetingDecisionRecords: FapMeetingDecisionRecord[]) => {
        if (!fapMeetingDecisionRecords.length) {
          return [];
        }

        return fapMeetingDecisionRecords.map((fapMeetingDecisionRecord) =>
          createFapMeetingDecisionObject(fapMeetingDecisionRecord)
        );
      });
  }

  async getFapProposalsWithReviewGradesAndRanking(
    fapProposalIds: number[]
  ): Promise<FapProposalWithReviewGradesAndRanking[]> {
    return database('fap_proposals as fp')
      .select([
        'fp.proposal_pk',
        database.raw('json_agg(fr.grade) review_grades'),
        'fp.fap_proposal_id',
        'fmd.meeting_score',
      ])
      .innerJoin('fap_meeting_decisions as fmd', {
        'fmd.fap_proposal_id': 'fp.fap_proposal_id',
      })
      .leftJoin('fap_reviews as fr', {
        'fr.proposal_pk': 'fp.proposal_pk',
        'fr.fap_id': 'fp.fap_id',
      })
      .whereIn('fp.fap_proposal_id', fapProposalIds)
      .groupBy(['fp.fap_proposal_id', 'fmd.meeting_score'])
      .then(
        (
          FapProposalWithReviewGradesAndRankingRecords: FapProposalWithReviewGradesAndRankingRecord[]
        ) => {
          const fapProposalWithReviewGradesAndRanking =
            FapProposalWithReviewGradesAndRankingRecords.map(
              (FapProposalWithReviewGradesAndRankingRecord) =>
                new FapProposalWithReviewGradesAndRanking(
                  FapProposalWithReviewGradesAndRankingRecord.proposal_pk,
                  FapProposalWithReviewGradesAndRankingRecord.review_grades ??
                    [], // Catch proposals with no reviews
                  FapProposalWithReviewGradesAndRankingRecord.fap_proposal_id,
                  FapProposalWithReviewGradesAndRankingRecord.meeting_score
                )
            );

          return fapProposalWithReviewGradesAndRanking;
        }
      );
  }

  async getRelatedUsersOnFap(id: number): Promise<number[]> {
    const relatedFaps = await database
      .select('f.fap_id')
      .distinct()
      .from('faps as f')
      .leftJoin('fap_secretaries as fs', 'fs.fap_id', 'f.fap_id')
      .leftJoin('fap_chairs as fc', 'fc.fap_id', 'f.fap_id')
      .leftJoin('fap_reviewers as fr', 'fr.fap_id', 'f.fap_id')
      .where(function () {
        this.where('fs.user_id', id)
          .orWhere('fc.user_id', id)
          .orWhere('fr.user_id', id);
      });

    if (relatedFaps.length === 0) {
      return [];
    }

    const relatedFapIds = relatedFaps.map((fap) => fap.fap_id);

    const secretaries = await database
      .select('user_id')
      .distinct()
      .from('fap_secretaries')
      .whereIn('fap_id', relatedFapIds);

    const chairs = await database
      .select('user_id')
      .distinct()
      .from('fap_chairs')
      .whereIn('fap_id', relatedFapIds);

    const reviewers = await database
      .select('user_id')
      .distinct()
      .from('fap_reviewers')
      .whereIn('fap_id', relatedFapIds);

    const relatedUsers = [
      ...chairs.map((r) => r.user_id),
      ...secretaries.map((r) => r.user_id),
      ...reviewers.map((r) => r.user_id),
    ];

    return relatedUsers;
  }

  async getSecretariesAndChairs(fap: Fap): Promise<Fap> {
    const recordSec: FapSecretariesRecord[] = await database
      .from('fap_secretaries')
      .select('*')
      .where({ fap_id: fap.id });

    const recordChair: FapChairsRecord[] = await database
      .from('fap_chairs')
      .select('*')
      .where({ fap_id: fap.id });

    return {
      ...fap,
      fapSecretariesUserIds: recordSec.map((sec) => sec.user_id),
      fapChairUserIds: recordChair.map((chair) => chair.user_id),
    };
  }

  async getInstrumentCodes(fapId: number, proposalPk: number) {
    const result = await database
      .select(
        /* eslint-disable quotes */
        database.raw(
          `STRING_AGG(DISTINCT i.short_code, ', ' ORDER BY i.short_code) as "instrumentShortcodes"`
        )
        /* eslint-enable quotes */
      )
      .from('fap_proposals as fp')
      .join('instruments as i', 'i.instrument_id', 'fp.instrument_id')
      .where('fp.fap_id', fapId)
      .where('fp.proposal_pk', proposalPk)
      .groupBy('fp.proposal_pk')
      .first();

    return result?.instrumentShortcodes ?? '';
  }

  async isFapProposalInstrumentSubmitted(
    proposalPk: number,
    instrumentId: number
  ): Promise<boolean> {
    return database('fap_proposals')
      .select()
      .where('proposal_pk', proposalPk)
      .andWhere('instrument_id', instrumentId)
      .first()
      .then((result?: FapProposalRecord) => {
        if (!result) {
          return false;
        }

        return result.fap_meeting_instrument_submitted;
      });
  }

  async isFapProposalInstrumentSubmittedById(
    fapProposalId: number
  ): Promise<boolean> {
    return database('fap_proposals')
      .select()
      .where('fap_proposal_id', fapProposalId)
      .first()
      .then((result?: FapProposalRecord) => {
        if (!result) {
          return false;
        }

        return result.fap_meeting_instrument_submitted;
      });
  }

  async setReviewerRank(
    fapReviewId: number,
    reviewer_id: number,
    rank: number
  ): Promise<boolean> {
    return database
      .update(
        {
          rank: rank,
        },
        ['*']
      )
      .from('fap_reviews')
      .where('review_id', fapReviewId)
      .andWhere('user_id', reviewer_id)
      .then((records: FapReviewsRecord[]) => {
        if (records === undefined || !records.length) {
          throw new GraphQLError('Fap assignment not found');
        }

        return true;
      });
  }

  async getFapReviewData(
    callId: number,
    fapId: number,
    instrumentId?: number | null
  ): Promise<FapReviewsRecord[]> {
    const query = database
      .select('*')
      .from('review_data')
      .where('fap_id', fapId);

    //The callId is set to 0 when no calls are selected in the frontend.
    if (callId != 0) {
      query.andWhere('call_id', callId);
    }

    if (instrumentId != null) {
      query.andWhere('instrument_id', instrumentId);
    }

    return await query;
  }

  async submitFapMeetings(
    callId: number,
    fapId: number,
    userId?: number
  ): Promise<FapProposal[]> {
    const allProposals: FapProposalRecord[] = await database
      .select('*')
      .from('fap_proposals')
      .where('fap_id', fapId)
      .andWhere('call_id', callId);

    const proposals: FapMeetingDecisionRecord[] = await database
      .select('fm.*')
      .from('fap_meeting_decisions as fm')
      .leftJoin(
        'fap_proposals as fp',
        'fm.fap_proposal_id',
        'fp.fap_proposal_id'
      )
      .where('fp.fap_id', fapId)
      .andWhere('fp.call_id', callId);

    const readyProposals: FapMeetingDecisionRecord[] = proposals.filter(
      (proposal) =>
        proposal.comment_for_management &&
        proposal.comment_for_user &&
        proposal.recommendation
    );

    await Promise.all(
      readyProposals.map((proposal) =>
        this.saveFapMeetingDecision(
          { ...createFapMeetingDecisionObject(proposal), submitted: true },
          userId
        )
      )
    );

    const incompleteProposals = allProposals.filter(
      (proposal) =>
        !readyProposals.find(
          (readyProp) => readyProp.fap_proposal_id === proposal.fap_proposal_id
        )
    );

    return incompleteProposals.map((proposal) =>
      createFapProposalObject(proposal)
    );
  }

  async getFapReviewVisibility(fapId: number): Promise<FapReviewVisibility> {
    const visibility = await database
      .select('rv.visibility')
      .from('faps as f')
      .join(
        'review_visibility as rv',
        'f.review_visibility',
        'rv.review_visibility_id'
      )
      .where('f.fap_id', fapId)
      .first();

    return visibility.visibility as FapReviewVisibility;
  }

  async getFapReviewVisibilityOptions(): Promise<ReviewVisibility[]> {
    return await database
      .select('*')
      .from('review_visibility')
      .then((records: ReviewVisibilityRecord[]) => {
        return records.map((record) => createFapReviewVisibilityObject(record));
      });
  }

  async getFapMeetingDecision(
    fapProposalId: number
  ): Promise<FapMeetingDecision | null> {
    const fapMeetingDecisionRecord: FapMeetingDecisionRecord | undefined =
      await database
        .select('*')
        .from('fap_meeting_decisions')
        .where('fap_proposal_id', fapProposalId)
        .first();

    if (!fapMeetingDecisionRecord) {
      return null;
    }

    return createFapMeetingDecisionObject(fapMeetingDecisionRecord);
  }

  async getFapMeetingScoreConfig(callId: number) {
    const config: { config: string } = await database
      .select('thq.config')
      .from('call as c')
      .join(
        'templates_has_questions as thq',
        'c.fap_review_template_id',
        'thq.template_id'
      )
      .where('c.call_id', callId)
      .andWhere('thq.question_id', 'fap_review_basis')
      .first();

    return createConfig<FapReviewBasisConfig>(
      DataType.FAP_REVIEW_BASIS,
      config.config
    );
  }
}
