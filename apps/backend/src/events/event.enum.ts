import {
  isExperimentESFApprovedByESR,
  isExperimentESFApprovedByIS,
  isExperimentESFRejectedByESR,
  isExperimentESFRejectedByIS,
  isExperimentESFSubmitted,
} from '../workflowEngine/guards';
import { isCallEndedGuard } from '../workflowEngine/guards/isCallEndedGuard';
import { isCallEndedInternalGuard } from '../workflowEngine/guards/isCallEndedInternalGuard';
import { isCallFapReviewEndedGuard } from '../workflowEngine/guards/isCallFapReviewEndedGuard';
import { isCallReviewEndedGuard } from '../workflowEngine/guards/isCallReviewEndedGuard';
import { isEveryFapInstrumentMeetingSubmittedForProposalGuard } from '../workflowEngine/guards/isEveryFapInstrumentMeetingSubmittedForProposalGuard';
import { isEveryFapInstrumentMeetingSubmittedGuard } from '../workflowEngine/guards/isEveryFapInstrumentMeetingSubmittedGuard';
import { isEveryFapReviewSubmittedForProposalGuard } from '../workflowEngine/guards/isEveryFapReviewSubmittedForProposalGuard';
import { isEveryFapSubmittedReviewRequirementMetForProposalGuard } from '../workflowEngine/guards/isEveryFapSubmittedReviewRequirementMetForProposalGuard';
import { isEveryFeasibilityReviewSubmittedForProposalGuard } from '../workflowEngine/guards/isEveryFeasibilityReviewSubmittedForProposalGuard';
import { isProposalAcceptedGuard } from '../workflowEngine/guards/isProposalAcceptedGuard';
import { isProposalAssignedToTechniquesGuard } from '../workflowEngine/guards/isProposalAssignedToTechniquesGuard';
import { isProposalBookingTimeActivatedGuard } from '../workflowEngine/guards/isProposalBookingTimeActivatedGuard';
import { isProposalBookingTimeCompletedGuard } from '../workflowEngine/guards/isProposalBookingTimeCompletedGuard';
import { isProposalFapMeetingInstrumentSubmittedGuard } from '../workflowEngine/guards/isProposalFapMeetingInstrumentSubmittedGuard';
import { isProposalFapMeetingInstrumentUnsubmittedGuard } from '../workflowEngine/guards/isProposalFapMeetingInstrumentUnsubmittedGuard';
import { isProposalFapReviewSubmittedGuard } from '../workflowEngine/guards/isProposalFapReviewSubmittedGuard';
import { isProposalFapsSelectedGuard } from '../workflowEngine/guards/isProposalFapsSelectedGuard';
import { isProposalFeasibilityOutcomeFeasibleGuard } from '../workflowEngine/guards/isProposalFeasibilityOutcomeFeasibleGuard';
import { isProposalFeasibilityOutcomePartiallyFeasibleGuard } from '../workflowEngine/guards/isProposalFeasibilityOutcomePartiallyFeasibleGuard';
import { isProposalFeasibilityOutcomeUnfeasibleGuard } from '../workflowEngine/guards/isProposalFeasibilityOutcomeUnfeasibleGuard';
import { isProposalFeasibilityReviewFeasibleGuard } from '../workflowEngine/guards/isProposalFeasibilityReviewFeasibleGuard';
import { isProposalFeasibilityReviewPartiallyFeasibleGuard } from '../workflowEngine/guards/isProposalFeasibilityReviewPartiallyFeasibleGuard';
import { isProposalFeasibilityReviewSubmittedGuard } from '../workflowEngine/guards/isProposalFeasibilityReviewSubmittedGuard';
import { isProposalFeasibilityReviewUnfeasibleGuard } from '../workflowEngine/guards/isProposalFeasibilityReviewUnfeasibleGuard';
import { isProposalInstrumentsSelectedGuard } from '../workflowEngine/guards/isProposalInstrumentsSelectedGuard';
import { isProposalManagementDecisionSubmittedGuard } from '../workflowEngine/guards/isProposalManagementDecisionSubmittedGuard';
import { isProposalNotifiedGuard } from '../workflowEngine/guards/isProposalNotifiedGuard';
import { isProposalRejectedGuard } from '../workflowEngine/guards/isProposalRejectedGuard';
import { isProposalReservedGuard } from '../workflowEngine/guards/isProposalReservedGuard';
import { isProposalSampleReviewSubmittedGuard } from '../workflowEngine/guards/isProposalSampleReviewSubmittedGuard';
import { isProposalSampleSafeGuard } from '../workflowEngine/guards/isProposalSampleSafeGuard';
import { isProposalSubmittedGuard } from '../workflowEngine/guards/isProposalSubmittedGuard';
import { GuardFn } from '../workflowEngine/stateMachine/stateMachine';

// NOTE: When creating new event we need to follow the same name standardization/convention: [WHERE]_[WHAT]
export enum Event {
  PROPOSAL_CREATED = 'PROPOSAL_CREATED',
  PROPOSAL_UPDATED = 'PROPOSAL_UPDATED',
  PROPOSAL_SUBMITTED = 'PROPOSAL_SUBMITTED',
  PROPOSAL_SUBMITTED_INTERNAL = 'PROPOSAL_SUBMITTED_INTERNAL',
  PROPOSAL_DELETED = 'PROPOSAL_DELETED',
  PROPOSAL_FEASIBILITY_REVIEW_FEASIBLE = 'PROPOSAL_FEASIBILITY_REVIEW_FEASIBLE',
  PROPOSAL_FEASIBILITY_REVIEW_PARTIALLY_FEASIBLE = 'PROPOSAL_FEASIBILITY_REVIEW_PARTIALLY_FEASIBLE',
  PROPOSAL_FEASIBILITY_REVIEW_UNFEASIBLE = 'PROPOSAL_FEASIBILITY_REVIEW_UNFEASIBLE',
  PROPOSAL_FAPS_SELECTED = 'PROPOSAL_FAPS_SELECTED',
  PROPOSAL_FAPS_REMOVED = 'PROPOSAL_FAPS_REMOVED',
  PROPOSAL_INSTRUMENTS_SELECTED = 'PROPOSAL_INSTRUMENTS_SELECTED',
  PROPOSAL_FEASIBILITY_REVIEW_UPDATED = 'PROPOSAL_FEASIBILITY_REVIEW_UPDATED',
  PROPOSAL_FEASIBILITY_REVIEW_SUBMITTED = 'PROPOSAL_FEASIBILITY_REVIEW_SUBMITTED',
  PROPOSAL_ALL_FEASIBILITY_REVIEWS_SUBMITTED = 'PROPOSAL_ALL_FEASIBILITY_REVIEWS_SUBMITTED',
  PROPOSAL_FEASIBILITY_OUTCOME_FEASIBLE = 'PROPOSAL_FEASIBILITY_OUTCOME_FEASIBLE',
  PROPOSAL_FEASIBILITY_OUTCOME_PARTIALLY_FEASIBLE = 'PROPOSAL_FEASIBILITY_OUTCOME_PARTIALLY_FEASIBLE',
  PROPOSAL_FEASIBILITY_OUTCOME_UNFEASIBLE = 'PROPOSAL_FEASIBILITY_OUTCOME_UNFEASIBLE',
  PROPOSAL_SAMPLE_REVIEW_SUBMITTED = 'PROPOSAL_SAMPLE_REVIEW_SUBMITTED',
  PROPOSAL_SAMPLE_SAFE = 'PROPOSAL_SAMPLE_SAFE',
  PROPOSAL_FAP_REVIEW_UPDATED = 'PROPOSAL_FAP_REVIEW_UPDATED',
  PROPOSAL_FAP_REVIEW_SUBMITTED = 'PROPOSAL_FAP_REVIEW_SUBMITTED',
  PROPOSAL_ALL_FAP_REVIEWS_SUBMITTED = 'PROPOSAL_ALL_FAP_REVIEWS_SUBMITTED',
  PROPOSAL_FAP_MEETING_SAVED = 'PROPOSAL_FAP_MEETING_SAVED',
  PROPOSAL_FAP_MEETING_SUBMITTED = 'PROPOSAL_FAP_MEETING_SUBMITTED',
  PROPOSAL_ALL_FAP_MEETINGS_SUBMITTED = 'PROPOSAL_ALL_FAP_MEETINGS_SUBMITTED',
  PROPOSAL_ALL_REVIEWS_SUBMITTED_FOR_ALL_FAPS = 'PROPOSAL_ALL_REVIEWS_SUBMITTED_FOR_ALL_FAPS',
  PROPOSAL_FAP_MEETING_RANKING_OVERWRITTEN = 'PROPOSAL_FAP_MEETING_RANKING_OVERWRITTEN',
  PROPOSAL_FAP_MEETING_REORDER = 'PROPOSAL_FAP_MEETING_REORDER',
  PROPOSAL_FAP_MEETING_INSTRUMENT_SUBMITTED = 'PROPOSAL_FAP_MEETING_INSTRUMENT_SUBMITTED',
  PROPOSAL_FAP_MEETING_INSTRUMENT_UNSUBMITTED = 'PROPOSAL_FAP_MEETING_INSTRUMENT_UNSUBMITTED',
  PROPOSAL_ALL_FAP_MEETING_INSTRUMENT_SUBMITTED = 'PROPOSAL_ALL_FAP_MEETING_INSTRUMENT_SUBMITTED',
  PROPOSAL_MANAGEMENT_DECISION_UPDATED = 'PROPOSAL_MANAGEMENT_DECISION_UPDATED',
  PROPOSAL_MANAGEMENT_DECISION_SUBMITTED = 'PROPOSAL_MANAGEMENT_DECISION_SUBMITTED',
  PROPOSAL_ACCEPTED = 'PROPOSAL_ACCEPTED',
  PROPOSAL_RESERVED = 'PROPOSAL_RESERVED',
  PROPOSAL_REJECTED = 'PROPOSAL_REJECTED',
  CALL_CREATED = 'CALL_CREATED',
  CALL_ENDED = 'CALL_ENDED',
  CALL_ENDED_INTERNAL = 'CALL_ENDED_INTERNAL',
  CALL_REVIEW_ENDED = 'CALL_REVIEW_ENDED',
  CALL_FAP_REVIEW_ENDED = 'CALL_FAP_REVIEW_ENDED',
  USER_UPDATED = 'USER_UPDATED',
  USER_ROLE_UPDATED = 'USER_ROLE_UPDATED',
  USER_DELETED = 'USER_DELETED',
  USER_PASSWORD_RESET_EMAIL = 'USER_PASSWORD_RESET_EMAIL',
  FAP_CREATED = 'FAP_CREATED',
  FAP_UPDATED = 'FAP_UPDATED',
  FAP_MEMBERS_ASSIGNED = 'FAP_MEMBERS_ASSIGNED',
  FAP_MEMBER_REMOVED = 'FAP_MEMBER_REMOVED',
  FAP_MEMBER_ASSIGNED_TO_PROPOSAL = 'FAP_MEMBER_ASSIGNED_TO_PROPOSAL',
  FAP_MEMBER_REMOVED_FROM_PROPOSAL = 'FAP_MEMBER_REMOVED_FROM_PROPOSAL',
  FAP_REVIEWER_NOTIFIED = 'FAP_REVIEWER_NOTIFIED',
  FAP_ALL_MEETINGS_SUBMITTED = 'FAP_ALL_MEETINGS_SUBMITTED',
  PROPOSAL_NOTIFIED = 'PROPOSAL_NOTIFIED',
  PROPOSAL_CLONED = 'PROPOSAL_CLONED',
  PROPOSAL_STATUS_ACTION_EXECUTED = 'PROPOSAL_STATUS_ACTION_EXECUTED',
  PROPOSAL_STATUS_CHANGED_BY_WORKFLOW = 'PROPOSAL_STATUS_CHANGED_BY_WORKFLOW',
  PROPOSAL_STATUS_CHANGED_BY_USER = 'PROPOSAL_STATUS_CHANGED_BY_USER',
  EXPERIMENT_SAFETY_STATUS_ACTION_EXECUTED = 'EXPERIMENT_SAFETY_STATUS_ACTION_EXECUTED',
  TOPIC_ANSWERED = 'TOPIC_ANSWERED',
  PROPOSAL_BOOKING_TIME_SLOT_ADDED = 'PROPOSAL_BOOKING_TIME_SLOT_ADDED',
  PROPOSAL_BOOKING_TIME_SLOTS_REMOVED = 'PROPOSAL_BOOKING_TIME_SLOTS_REMOVED',
  PROPOSAL_BOOKING_TIME_ACTIVATED = 'PROPOSAL_BOOKING_TIME_ACTIVATED',
  PROPOSAL_BOOKING_TIME_COMPLETED = 'PROPOSAL_BOOKING_TIME_COMPLETED',
  PROPOSAL_BOOKING_TIME_UPDATED = 'PROPOSAL_BOOKING_TIME_UPDATED',
  PROPOSAL_BOOKING_TIME_REOPENED = 'PROPOSAL_BOOKING_TIME_REOPENED',
  PROPOSAL_CO_PROPOSER_INVITES_UPDATED = 'PROPOSAL_CO_PROPOSER_INVITES_UPDATED',
  PROPOSAL_CO_PROPOSER_INVITE_SENT = 'PROPOSAL_CO_PROPOSER_INVITE_SENT',
  PROPOSAL_CO_PROPOSER_INVITE_ACCEPTED = 'PROPOSAL_CO_PROPOSER_INVITE_ACCEPTED',
  PROPOSAL_DATA_ACCESS_INVITES_UPDATED = 'PROPOSAL_DATA_ACCESS_INVITES_UPDATED',
  PROPOSAL_DATA_ACCESS_INVITE_SENT = 'PROPOSAL_DATA_ACCESS_INVITE_SENT',
  PROPOSAL_DATA_ACCESS_INVITE_ACCEPTED = 'PROPOSAL_DATA_ACCESS_INVITE_ACCEPTED',
  PROPOSAL_VISIT_REGISTRATION_INVITES_UPDATED = 'PROPOSAL_VISIT_REGISTRATION_INVITES_UPDATED',
  PROPOSAL_VISIT_REGISTRATION_INVITE_SENT = 'PROPOSAL_VISIT_REGISTRATION_INVITE_SENT',
  PROPOSAL_VISIT_REGISTRATION_INVITE_ACCEPTED = 'PROPOSAL_VISIT_REGISTRATION_INVITE_ACCEPTED',
  INSTRUMENT_CREATED = 'INSTRUMENT_CREATED',
  INSTRUMENT_UPDATED = 'INSTRUMENT_UPDATED',
  INSTRUMENT_DELETED = 'INSTRUMENT_DELETED',
  INSTRUMENT_ASSIGNED_TO_SCIENTIST = 'INSTRUMENT_ASSIGNED_TO_SCIENTIST',
  PREDEFINED_MESSAGE_CREATED = 'PREDEFINED_MESSAGE_CREATED',
  PREDEFINED_MESSAGE_UPDATED = 'PREDEFINED_MESSAGE_UPDATED',
  PREDEFINED_MESSAGE_DELETED = 'PREDEFINED_MESSAGE_DELETED',
  INTERNAL_REVIEW_CREATED = 'INTERNAL_REVIEW_CREATED',
  INTERNAL_REVIEW_UPDATED = 'INTERNAL_REVIEW_UPDATED',
  INTERNAL_REVIEW_DELETED = 'INTERNAL_REVIEW_DELETED',
  TECHNIQUE_CREATED = 'TECHNIQUE_CREATED',
  TECHNIQUE_UPDATED = 'TECHNIQUE_UPDATED',
  TECHNIQUE_DELETED = 'TECHNIQUE_DELETED',
  INSTRUMENTS_ASSIGNED_TO_TECHNIQUE = 'INSTRUMENTS_ASSIGNED_TO_TECHNIQUE',
  INSTRUMENTS_REMOVED_FROM_TECHNIQUE = 'INSTRUMENTS_REMOVED_FROM_TECHNIQUE',
  PROPOSAL_ASSIGNED_TO_TECHNIQUES = 'PROPOSAL_ASSIGNED_TO_TECHNIQUES',
  VISIT_REGISTRATION_APPROVED = 'VISIT_REGISTRATION_APPROVED',
  VISIT_REGISTRATION_UPDATED = 'VISIT_REGISTRATION_UPDATED',
  VISIT_REGISTRATION_CANCELLED = 'VISIT_REGISTRATION_CANCELLED',
  EXPERIMENT_ESF_SUBMITTED = 'EXPERIMENT_ESF_SUBMITTED',
  EXPERIMENT_ESF_APPROVED_BY_IS = 'EXPERIMENT_ESF_APPROVED_BY_IS',
  EXPERIMENT_ESF_REJECTED_BY_IS = 'EXPERIMENT_ESF_REJECTED_BY_IS',
  EXPERIMENT_ESF_APPROVED_BY_ESR = 'EXPERIMENT_ESF_APPROVED_BY_ESR',
  EXPERIMENT_ESF_REJECTED_BY_ESR = 'EXPERIMENT_ESF_REJECTED_BY_ESR',
  DATA_ACCESS_USERS_UPDATED = 'DATA_ACCESS_USERS_UPDATED',
  EXPERIMENT_SAFETY_MANAGEMENT_DECISION_SUBMITTED_BY_IS = 'EXPERIMENT_SAFETY_MANAGEMENT_DECISION_SUBMITTED_BY_IS',
  EXPERIMENT_SAFETY_MANAGEMENT_DECISION_SUBMITTED_BY_ESR = 'EXPERIMENT_SAFETY_MANAGEMENT_DECISION_SUBMITTED_BY_ESR',
  EXPERIMENT_SAFETY_STATUS_CHANGED_BY_USER = 'EXPERIMENT_SAFETY_STATUS_CHANGED_BY_USER',
  EXPERIMENT_SAFETY_STATUS_CHANGED_BY_WORKFLOW = 'EXPERIMENT_SAFETY_STATUS_CHANGED_BY_WORKFLOW',
  EMAIL_TEMPLATE_CREATED = 'EMAIL_TEMPLATE_CREATED',
  EMAIL_TEMPLATE_UPDATED = 'EMAIL_TEMPLATE_UPDATED',
  EMAIL_TEMPLATE_DELETED = 'EMAIL_TEMPLATE_DELETED',
  VISIT_CREATED = 'VISIT_CREATED',
  EXPERIMENT_UPDATED = 'EXPERIMENT_UPDATED',
}

interface EventMetadata {
  label: string;
  guard?: GuardFn;
}

export const EventMetadataByEvent = new Map<Event, EventMetadata>([
  [Event.PROPOSAL_CREATED, { label: 'Event occurs when proposal is created' }],
  [Event.PROPOSAL_UPDATED, { label: 'Event occurs when proposal is updated' }],
  [
    Event.PROPOSAL_SUBMITTED,
    {
      label: 'Event occurs when proposal is submitted',
      guard: isProposalSubmittedGuard,
    },
  ],
  [
    Event.PROPOSAL_SUBMITTED_INTERNAL,
    {
      label:
        'Event occurs when proposal is submitted during internal call open',
    },
  ],
  [Event.PROPOSAL_DELETED, { label: 'Event occurs when proposal is removed' }],
  [
    Event.PROPOSAL_FEASIBILITY_REVIEW_FEASIBLE,
    {
      label:
        'Event occurs when proposal feasibility review is submitted with value of feasible',
      guard: isProposalFeasibilityReviewFeasibleGuard,
    },
  ],
  [
    Event.PROPOSAL_FEASIBILITY_REVIEW_PARTIALLY_FEASIBLE,
    {
      label:
        'Event occurs when proposal feasibility review is submitted with value of partially feasible',
      guard: isProposalFeasibilityReviewPartiallyFeasibleGuard,
    },
  ],
  [
    Event.PROPOSAL_FEASIBILITY_REVIEW_UNFEASIBLE,
    {
      label:
        'Event occurs when proposal feasibility review is submitted with value of unfeasible',
      guard: isProposalFeasibilityReviewUnfeasibleGuard,
    },
  ],
  [
    Event.PROPOSAL_FAPS_SELECTED,
    {
      label: 'Event occurs when FAPs are assigned to a proposal',
      guard: isProposalFapsSelectedGuard,
    },
  ],
  [
    Event.PROPOSAL_FAPS_REMOVED,
    { label: 'Event occurs when proposal is removed from a FAPs' },
  ],
  [
    Event.PROPOSAL_INSTRUMENTS_SELECTED,
    {
      label: 'Event occurs when instrument/s gets assigned to a proposal',
      guard: isProposalInstrumentsSelectedGuard,
    },
  ],
  [
    Event.PROPOSAL_FEASIBILITY_REVIEW_UPDATED,
    { label: 'Event occurs when proposal feasibility review is updated' },
  ],
  [
    Event.PROPOSAL_FEASIBILITY_REVIEW_SUBMITTED,
    {
      label:
        'Event occurs when proposal feasibility review is submitted with any value',
      guard: isProposalFeasibilityReviewSubmittedGuard,
    },
  ],
  [
    Event.PROPOSAL_ALL_FEASIBILITY_REVIEWS_SUBMITTED,
    {
      label:
        'Event occurs when every feasibility review on a proposal is submitted',
      guard: isEveryFeasibilityReviewSubmittedForProposalGuard,
    },
  ],
  [
    Event.PROPOSAL_FEASIBILITY_OUTCOME_FEASIBLE,
    {
      label:
        'Event occurs when every feasibility review on a proposal is submitted and all of them are feasible',
      guard: isProposalFeasibilityOutcomeFeasibleGuard,
    },
  ],
  [
    Event.PROPOSAL_FEASIBILITY_OUTCOME_PARTIALLY_FEASIBLE,
    {
      label:
        'Event occurs when every feasibility review on a proposal is submitted and they are neither all feasible nor all unfeasible',
      guard: isProposalFeasibilityOutcomePartiallyFeasibleGuard,
    },
  ],
  [
    Event.PROPOSAL_FEASIBILITY_OUTCOME_UNFEASIBLE,
    {
      label:
        'Event occurs when every feasibility review on a proposal is submitted and all of them are unfeasible',
      guard: isProposalFeasibilityOutcomeUnfeasibleGuard,
    },
  ],
  [
    Event.PROPOSAL_SAMPLE_REVIEW_SUBMITTED,
    {
      label:
        'Event occurs when proposal sample review gets submitted with any value',
      guard: isProposalSampleReviewSubmittedGuard,
    },
  ],
  [
    Event.PROPOSAL_SAMPLE_SAFE,
    {
      label:
        'Event occurs when proposal sample review gets submitted with value of low risk',
      guard: isProposalSampleSafeGuard,
    },
  ],
  [
    Event.PROPOSAL_FAP_REVIEW_UPDATED,
    {
      label: 'Event occurs when at least one proposal FAP review is updated',
    },
  ],
  [
    Event.PROPOSAL_FAP_REVIEW_SUBMITTED,
    {
      label: 'Event occurs when at least one proposal FAP review is submitted',
      guard: isProposalFapReviewSubmittedGuard,
    },
  ],
  [
    Event.PROPOSAL_ALL_FAP_REVIEWS_SUBMITTED,
    {
      label:
        'Event occurs when every FAP review on a proposal is submitted for the current FAP',
      guard: isEveryFapReviewSubmittedForProposalGuard,
    },
  ],
  [
    Event.PROPOSAL_FAP_MEETING_SAVED,
    { label: 'Event occurs when FAP meeting is saved on a proposal' },
  ],
  [
    Event.PROPOSAL_FAP_MEETING_SUBMITTED,
    { label: 'Event occurs when FAP meeting is submitted on a proposal' },
  ],
  [
    Event.PROPOSAL_ALL_FAP_MEETINGS_SUBMITTED,
    {
      label: 'Event occurs when every FAP meeting on a proposal is submitted',
      guard: isEveryFapInstrumentMeetingSubmittedGuard,
    },
  ],
  [
    Event.PROPOSAL_ALL_REVIEWS_SUBMITTED_FOR_ALL_FAPS,
    {
      label:
        'Event occurs when every review on a proposal is submitted across every FAP',
      guard: isEveryFapSubmittedReviewRequirementMetForProposalGuard,
    },
  ],
  [
    Event.PROPOSAL_FAP_MEETING_RANKING_OVERWRITTEN,
    {
      label:
        'Event occurs when FAP meeting ranking is overwritten on a proposal',
    },
  ],
  [
    Event.PROPOSAL_FAP_MEETING_REORDER,
    {
      label:
        'Event occurs when proposals are reordered in FAP meeting components',
    },
  ],
  [
    Event.PROPOSAL_FAP_MEETING_INSTRUMENT_SUBMITTED,
    {
      label:
        'Event occurs when instrument is submitted after FAP meeting is finalized',
      guard: isProposalFapMeetingInstrumentSubmittedGuard,
    },
  ],
  [
    Event.PROPOSAL_FAP_MEETING_INSTRUMENT_UNSUBMITTED,
    {
      label: 'Event occurs when instrument is unsubmitted in the FAP meeting',
      guard: isProposalFapMeetingInstrumentUnsubmittedGuard,
    },
  ],
  [
    Event.PROPOSAL_ALL_FAP_MEETING_INSTRUMENT_SUBMITTED,
    {
      label:
        'Event occurs when every FAP linked to a proposal has its instrument meeting submitted',
      guard: isEveryFapInstrumentMeetingSubmittedForProposalGuard,
    },
  ],
  [
    Event.PROPOSAL_MANAGEMENT_DECISION_UPDATED,
    {
      label: 'Event occurs when proposal management decision is updated',
    },
  ],
  [
    Event.PROPOSAL_MANAGEMENT_DECISION_SUBMITTED,
    {
      label: 'Event occurs when proposal management decision is submitted',
      guard: isProposalManagementDecisionSubmittedGuard,
    },
  ],
  [
    Event.PROPOSAL_ACCEPTED,
    {
      label: 'Event occurs when proposal gets final decision as accepted',
      guard: isProposalAcceptedGuard,
    },
  ],
  [
    Event.PROPOSAL_RESERVED,
    {
      label: 'Event occurs when proposal gets reserved',
      guard: isProposalReservedGuard,
    },
  ],
  [
    Event.PROPOSAL_REJECTED,
    {
      label: 'Event occurs when proposal gets rejected',
      guard: isProposalRejectedGuard,
    },
  ],
  [Event.CALL_CREATED, { label: 'Event occurs on a when a call is created' }],
  [
    Event.CALL_ENDED,
    {
      label: 'Event occurs on a specific call end date set on the call',
      guard: isCallEndedGuard,
    },
  ],
  [
    Event.CALL_ENDED_INTERNAL,
    {
      label:
        'Event occurs on a specific call internal end date set on the call',
      guard: isCallEndedInternalGuard,
    },
  ],
  [
    Event.CALL_REVIEW_ENDED,
    {
      label: 'Event occurs on a specific call review end date set on the call',
      guard: isCallReviewEndedGuard,
    },
  ],
  [
    Event.CALL_FAP_REVIEW_ENDED,
    {
      label:
        'Event occurs on a specific call FAP review end date set on the call',
      guard: isCallFapReviewEndedGuard,
    },
  ],
  [Event.USER_UPDATED, { label: 'Event occurs when user is updated' }],
  [
    Event.USER_ROLE_UPDATED,
    { label: 'Event occurs when user roles are updated' },
  ],
  [Event.USER_DELETED, { label: 'Event occurs when user is removed' }],
  [
    Event.USER_PASSWORD_RESET_EMAIL,
    { label: 'Event occurs when user password is reset by email' },
  ],
  [Event.FAP_CREATED, { label: 'Event occurs when FAP is created' }],
  [Event.FAP_UPDATED, { label: 'Event occurs when FAP is updated' }],
  [
    Event.FAP_MEMBERS_ASSIGNED,
    { label: 'Event occurs when we assign member/s to a FAP' },
  ],
  [
    Event.FAP_REVIEWER_NOTIFIED,
    {
      label:
        'Event occurs when we notify the FAP reviewer, about its not submitted review, by email 2 days before the review end date',
    },
  ],
  [
    Event.FAP_MEMBER_REMOVED,
    { label: 'Event occurs when FAP member gets removed from the panel' },
  ],
  [
    Event.FAP_MEMBER_ASSIGNED_TO_PROPOSAL,
    {
      label:
        'Event occurs when FAP member gets assigned to a proposal for a review',
    },
  ],
  [
    Event.FAP_MEMBER_REMOVED_FROM_PROPOSAL,
    {
      label: 'Event occurs when FAP member is removed from proposal for review',
    },
  ],
  [
    Event.FAP_ALL_MEETINGS_SUBMITTED,
    {
      label:
        'Event occurs when all the FAP meetings are submitted for all of the proposals',
    },
  ],
  [
    Event.PROPOSAL_NOTIFIED,
    {
      label: 'Event occurs when proposal is notified',
      guard: isProposalNotifiedGuard,
    },
  ],
  [Event.PROPOSAL_CLONED, { label: 'Event occurs when proposal is cloned' }],
  [
    Event.PROPOSAL_STATUS_ACTION_EXECUTED,
    {
      label:
        'Event occurs when the proposal status action is being executed in the status engine',
    },
  ],
  [
    Event.EXPERIMENT_SAFETY_STATUS_ACTION_EXECUTED,
    {
      label:
        'Event occurs when the experiment safety status action is being executed in the status engine',
    },
  ],
  [
    Event.PROPOSAL_CO_PROPOSER_INVITES_UPDATED,
    {
      label: 'Event occurs when co-proposer invites are updated for a proposal',
    },
  ],
  [
    Event.PROPOSAL_CO_PROPOSER_INVITE_SENT,
    { label: 'Event occurs when co-proposer invite is sent to a user' },
  ],
  [
    Event.PROPOSAL_CO_PROPOSER_INVITE_ACCEPTED,
    {
      label:
        'Event occurs when user accepts the co-proposer claim for a proposal',
    },
  ],
  [
    Event.PROPOSAL_DATA_ACCESS_INVITES_UPDATED,
    {
      label:
        'Event occurs when data access user invites are updated for a proposal',
    },
  ],
  [
    Event.PROPOSAL_DATA_ACCESS_INVITE_SENT,
    { label: 'Event occurs when data access user invite is sent to a user' },
  ],
  [
    Event.PROPOSAL_DATA_ACCESS_INVITE_ACCEPTED,
    {
      label:
        'Event occurs when user accepts the data access claim for a proposal',
    },
  ],
  [
    Event.PROPOSAL_VISIT_REGISTRATION_INVITES_UPDATED,
    {
      label:
        'Event occurs when visit registration invites are updated for a proposal',
    },
  ],
  [
    Event.PROPOSAL_VISIT_REGISTRATION_INVITE_SENT,
    { label: 'Event occurs when visit registration invite is sent to a user' },
  ],
  [
    Event.PROPOSAL_VISIT_REGISTRATION_INVITE_ACCEPTED,
    {
      label:
        'Event occurs when user accepts the visit registration claim for a proposal',
    },
  ],
  [
    Event.PROPOSAL_STATUS_CHANGED_BY_WORKFLOW,
    {
      label:
        'Event occurs when the proposal status was changed by the workflow engine',
    },
  ],
  [
    Event.PROPOSAL_STATUS_CHANGED_BY_USER,
    {
      label: 'Event occurs when the proposal status was changed by the user',
    },
  ],
  [
    Event.TOPIC_ANSWERED,
    {
      label:
        'Event occurs when the user clicks save on a topic in any questionary',
    },
  ],
  [
    Event.PROPOSAL_BOOKING_TIME_SLOT_ADDED,
    { label: 'Event occurs when the new time slot is booked in the scheduler' },
  ],
  [
    Event.PROPOSAL_BOOKING_TIME_SLOTS_REMOVED,
    {
      label: 'Event occurs when the time slots are removed in the scheduler',
    },
  ],
  [
    Event.PROPOSAL_BOOKING_TIME_ACTIVATED,
    {
      label:
        'Event occurs when the time slot booking is activated in the scheduler',
      guard: isProposalBookingTimeActivatedGuard,
    },
  ],
  [
    Event.PROPOSAL_BOOKING_TIME_COMPLETED,
    {
      label:
        'Event occurs when the time slot booking is completed in the scheduler',
      guard: isProposalBookingTimeCompletedGuard,
    },
  ],
  [
    Event.PROPOSAL_BOOKING_TIME_UPDATED,
    {
      label:
        'Event occurs when the time slot booking is updated in the scheduler',
    },
  ],
  [
    Event.PROPOSAL_BOOKING_TIME_REOPENED,
    {
      label:
        'Event occurs when the time slot booking is re-opened in the scheduler',
    },
  ],
  [
    Event.INSTRUMENT_CREATED,
    { label: 'Event occurs when the instrument is created' },
  ],
  [
    Event.INSTRUMENT_UPDATED,
    { label: 'Event occurs when the instrument is updated' },
  ],
  [
    Event.INSTRUMENT_DELETED,
    { label: 'Event occurs when the instrument is removed' },
  ],
  [
    Event.INSTRUMENT_ASSIGNED_TO_SCIENTIST,
    {
      label: 'Event occurs when instrument is assigned to a scientist',
    },
  ],
  [
    Event.PREDEFINED_MESSAGE_CREATED,
    { label: 'Event occurs when predefined message is created' },
  ],
  [
    Event.PREDEFINED_MESSAGE_UPDATED,
    { label: 'Event occurs when predefined message is updated' },
  ],
  [
    Event.PREDEFINED_MESSAGE_DELETED,
    { label: 'Event occurs when predefined message is removed' },
  ],
  [
    Event.INTERNAL_REVIEW_CREATED,
    {
      label: 'Event occurs when internal (technical) review is created',
    },
  ],
  [
    Event.INTERNAL_REVIEW_UPDATED,
    {
      label: 'Event occurs when internal (technical) review is updated',
    },
  ],
  [
    Event.INTERNAL_REVIEW_DELETED,
    {
      label: 'Event occurs when internal (technical) review is removed',
    },
  ],
  [
    Event.TECHNIQUE_CREATED,
    { label: 'Event occurs when the technique is created' },
  ],
  [
    Event.TECHNIQUE_UPDATED,
    { label: 'Event occurs when the technique is updated' },
  ],
  [
    Event.TECHNIQUE_DELETED,
    { label: 'Event occurs when the technique is removed' },
  ],
  [
    Event.INSTRUMENTS_ASSIGNED_TO_TECHNIQUE,
    {
      label: 'Event occurs when instruments are assigned to a technique',
    },
  ],
  [
    Event.INSTRUMENTS_REMOVED_FROM_TECHNIQUE,
    {
      label: 'Event occurs when instruments are removed from a technique',
    },
  ],
  [
    Event.PROPOSAL_ASSIGNED_TO_TECHNIQUES,
    {
      label: 'Event occurs when a proposal is assigned to techniques',
      guard: isProposalAssignedToTechniquesGuard,
    },
  ],
  [Event.VISIT_CREATED, { label: 'Event occurs when visit is created' }],
  [
    Event.VISIT_REGISTRATION_APPROVED,
    { label: 'Event occurs when visit registration is approved' },
  ],
  [
    Event.VISIT_REGISTRATION_CANCELLED,
    { label: 'Event occurs when visit registration is cancelled' },
  ],
  [
    Event.EXPERIMENT_ESF_SUBMITTED,
    {
      label: 'Event occurs when experiment ESF is submitted',
      guard: isExperimentESFSubmitted,
    },
  ],
  [
    Event.EXPERIMENT_ESF_APPROVED_BY_IS,
    {
      label: 'Event occurs when experiment ESF is approved by IS',
      guard: isExperimentESFApprovedByIS,
    },
  ],
  [
    Event.EXPERIMENT_ESF_REJECTED_BY_IS,
    {
      label: 'Event occurs when experiment ESF is rejected by IS',
      guard: isExperimentESFRejectedByIS,
    },
  ],
  [
    Event.EXPERIMENT_ESF_APPROVED_BY_ESR,
    {
      label: 'Event occurs when experiment ESF is approved by ESR',
      guard: isExperimentESFApprovedByESR,
    },
  ],
  [
    Event.EXPERIMENT_ESF_REJECTED_BY_ESR,
    {
      label: 'Event occurs when experiment ESF is rejected by ESR',
      guard: isExperimentESFRejectedByESR,
    },
  ],
  [
    Event.DATA_ACCESS_USERS_UPDATED,
    { label: 'Event occurs when data access users are updated' },
  ],
  [
    Event.EXPERIMENT_SAFETY_MANAGEMENT_DECISION_SUBMITTED_BY_IS,
    {
      label:
        'Event occurs when experiment safety management decision is submitted by IS',
    },
  ],
  [
    Event.EXPERIMENT_SAFETY_MANAGEMENT_DECISION_SUBMITTED_BY_ESR,
    {
      label:
        'Event occurs when experiment safety management decision is submitted by ESR',
    },
  ],
  [
    Event.EXPERIMENT_SAFETY_STATUS_CHANGED_BY_USER,
    { label: 'Event occurs when experiment safety status is changed by user' },
  ],
  [
    Event.EXPERIMENT_SAFETY_STATUS_CHANGED_BY_WORKFLOW,
    {
      label:
        'Event occurs when experiment safety status is changed by workflow',
    },
  ],
  [
    Event.EMAIL_TEMPLATE_CREATED,
    { label: 'Event occurs when email template is created' },
  ],
  [
    Event.EMAIL_TEMPLATE_UPDATED,
    { label: 'Event occurs when email template is updated' },
  ],
  [
    Event.EMAIL_TEMPLATE_DELETED,
    { label: 'Event occurs when email template is deleted' },
  ],
  [Event.VISIT_CREATED, { label: 'Event occurs when visit is created' }],
  [
    Event.EMAIL_TEMPLATE_CREATED,
    { label: 'Event occurs when email template is created' },
  ],
  [
    Event.EMAIL_TEMPLATE_UPDATED,
    { label: 'Event occurs when email template is updated' },
  ],
  [
    Event.EMAIL_TEMPLATE_DELETED,
    { label: 'Event occurs when email template is deleted' },
  ],
  [
    Event.EXPERIMENT_UPDATED,
    { label: 'Event occurs when experiment is updated' },
  ],
]);
