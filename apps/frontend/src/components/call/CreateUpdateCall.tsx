import Typography from '@mui/material/Typography';
import {
  createCallValidationSchemas,
  updateCallValidationSchemas,
} from '@user-office-software/duo-validation/lib/Call';
import { DateTime } from 'luxon';
import React from 'react';

import { Wizard, WizardStep } from 'components/common/MultistepWizard';
import UOLoader from 'components/common/UOLoader';
import {
  AllocationTimeUnits,
  TemplateGroupId,
  WorkflowType,
} from 'generated/sdk';
import { graphql } from 'gql';
import {
  CreateCallInput,
  CreateUpdateCall_CallQuery,
  UpdateCallInput,
} from 'gql/graphql';
import { useFormattedDateTime } from 'hooks/admin/useFormattedDateTime';
import { useActiveTemplates } from 'hooks/call/useCallTemplates';
import { useQuery } from 'hooks/common/useQuery';
import { useRequestWithFeedback } from 'hooks/common/useRequest';
import { useWorkflowsData } from 'hooks/settings/useWorkflowsData';

import CallGeneralInfo from './CallGeneralInfo';
import CallNotificationAndCycleInfo from './CallNotificationAndCycleInfo';
import CallReviewsInfo from './CallReviewsInfo';

const CreateUpdateCallQuery = graphql(`
  query CreateUpdateCall_Call($callId: Int!) {
    call(callId: $callId) {
      id
      shortCode
      title
      description
      startCall
      endCall
      endCallInternal
      startReview
      endReview
      startFapReview
      endFapReview
      startNotify
      endNotify
      startCycle
      endCycle
      cycleComment
      submissionMessage
      referenceNumberFormat
      allocationTimeUnit
      proposalWorkflowId
      experimentWorkflowId
      templateId
      esiTemplateId
      proposalPdfTemplateId
      experimentSafetyPdfTemplateId
      fapReviewTemplateId
      technicalReviewTemplateId
      faps {
        id
      }
    }
  }
`);

const CreateCallMutation = graphql(`
  mutation CreateUpdateCall_CreateCall($input: CreateCallInput!) {
    createCall(createCallInput: $input) {
      id
    }
  }
`);

const UpdateCallMutation = graphql(`
  mutation CreateUpdateCall_UpdateCall($input: UpdateCallInput!) {
    updateCall(updateCallInput: $input) {
      id
    }
  }
`);

type CallFormProps = {
  call: CreateUpdateCall_CallQuery['call'];
  close: (saved: boolean) => void;
};

const CallForm = ({ call, close }: CallFormProps) => {
  const { request } = useRequestWithFeedback();
  const { timezone } = useFormattedDateTime();

  const { templates: proposalTemplates, refreshTemplates: reloadProposal } =
    useActiveTemplates(TemplateGroupId.PROPOSAL, call?.templateId);

  const { templates: proposalEsiTemplates, refreshTemplates: reloadEsi } =
    useActiveTemplates(TemplateGroupId.PROPOSAL_ESI, call?.esiTemplateId);

  const {
    templates: proposalPdfTemplates,
    refreshTemplates: reloadProposalPdfTemplates,
  } = useActiveTemplates(
    TemplateGroupId.PROPOSAL_PDF,
    call?.proposalPdfTemplateId
  );

  const {
    templates: experimentSafetyPdfTemplates,
    refreshTemplates: reloadExperimentSafetyPdfTemplates,
  } = useActiveTemplates(
    TemplateGroupId.EXPERIMENT_SAFETY_PDF,
    call?.experimentSafetyPdfTemplateId
  );

  const {
    templates: fapReviewTemplates,
    refreshTemplates: reloadFapReviewTemplates,
  } = useActiveTemplates(TemplateGroupId.FAP_REVIEW, call?.fapReviewTemplateId);

  const {
    templates: technicalReviewTemplates,
    refreshTemplates: reloadTechnicalReviewTemplates,
  } = useActiveTemplates(
    TemplateGroupId.TECHNICAL_REVIEW,
    call?.technicalReviewTemplateId
  );

  const {
    workflows: proposalWorkflows,
    loadingWorkflows: loadingProposalWorkflows,
    refreshWorkflows: reloadProposalWorkflows,
  } = useWorkflowsData(WorkflowType.PROPOSAL);

  const {
    workflows: experimentWorkflows,
    loadingWorkflows: loadingExperimentWorkflows,
    refreshWorkflows: reloadExperimentWorkflows,
  } = useWorkflowsData(WorkflowType.EXPERIMENT);

  const currentDayStart = DateTime.now()
    .setZone(timezone || undefined)
    .startOf('day');
  const currentDayEnd = DateTime.now()
    .setZone(timezone || undefined)
    .endOf('day')
    .set({ second: 0, millisecond: 0 });

  const getDateTimeFromISO = (value: string) =>
    DateTime.fromISO(value, {
      zone: timezone || undefined,
    }).isValid
      ? DateTime.fromISO(value, {
          zone: timezone || undefined,
        })
      : null;

  const initialValues = call
    ? {
        ...call,
        title: call.title || '',
        description: call.description || '',
        templateId: call.templateId,
        esiTemplateId: call.esiTemplateId,
        proposalPdfTemplateId: call.proposalPdfTemplateId,
        experimentSafetyPdfTemplateId: call.experimentSafetyPdfTemplateId,
        fapReviewTemplateId: call.fapReviewTemplateId,
        technicalReviewTemplateId: call.technicalReviewTemplateId,
        proposalWorkflowId: call.proposalWorkflowId,
        referenceNumberFormat: call.referenceNumberFormat || '',
        startCall: getDateTimeFromISO(call.startCall),
        endCall: getDateTimeFromISO(call.endCall),
        startEndDate: {
          from: getDateTimeFromISO(call.startCall),
          to: getDateTimeFromISO(call.endCall),
        },
        startReview: getDateTimeFromISO(call.startReview),
        endReview: getDateTimeFromISO(call.endReview),
        startFapReview: getDateTimeFromISO(call.startFapReview),
        endFapReview: getDateTimeFromISO(call.endFapReview),
        startNotify: getDateTimeFromISO(call.startNotify),
        endNotify: getDateTimeFromISO(call.endNotify),
        startCycle: getDateTimeFromISO(call.startCycle),
        endCycle: getDateTimeFromISO(call.endCycle),
        submissionMessage: call.submissionMessage || '',
        faps: call.faps?.map((fap) => fap.id),
      }
    : {
        shortCode: '',
        startCall: currentDayStart,
        endCall: currentDayEnd,
        startEndDate: {
          from: getDateTimeFromISO(currentDayStart.toISO() || ''),
          to: getDateTimeFromISO(currentDayEnd.toISO() || ''),
        },
        referenceNumberFormat: '',
        startReview: currentDayStart,
        endReview: currentDayEnd,
        startFapReview: currentDayStart,
        endFapReview: currentDayEnd,
        startNotify: currentDayStart,
        endNotify: currentDayEnd,
        startCycle: currentDayStart,
        endCycle: currentDayEnd,
        cycleComment: '',
        proposalWorkflowId: null,
        templateId: null,
        esiTemplateId: null,
        fapReviewTemplateId: null,
        technicalReviewTemplateId: null,
        allocationTimeUnit: AllocationTimeUnits.DAY,
        title: '',
        description: '',
        submissionMessage: '',
        faps: [],
      };

  return (
    <>
      <Typography variant="h6" component="h1">
        {call ? 'Update the call' : 'Create new call'}
      </Typography>
      <Wizard
        initialValues={initialValues}
        onSubmit={async ({ startEndDate, ...values }) => {
          const input = {
            ...values,
            startCall: startEndDate.from,
            endCall: startEndDate.to,
          };
          if (call) {
            await request(
              UpdateCallMutation,
              { input: { ...input, id: call.id } as UpdateCallInput },
              { toastSuccessMessage: 'Call updated successfully!' }
            );
          } else {
            await request(
              CreateCallMutation,
              { input: input as CreateCallInput },
              { toastSuccessMessage: 'Call created successfully!' }
            );
          }
          close(true);
        }}
        shouldCreate={!call}
      >
        <WizardStep
          title="General"
          validationSchema={
            !!call
              ? updateCallValidationSchemas[0]
              : createCallValidationSchemas[0]
          }
        >
          <CallGeneralInfo
            reloadTemplates={reloadProposal}
            reloadEsi={reloadEsi}
            reloadProposalPdfTemplates={reloadProposalPdfTemplates}
            reloadExperimentSafetyPdfTemplates={
              reloadExperimentSafetyPdfTemplates
            }
            reloadFapReviewTemplates={reloadFapReviewTemplates}
            reloadTechnicalReviewTemplates={reloadTechnicalReviewTemplates}
            reloadProposalWorkflows={reloadProposalWorkflows}
            templates={proposalTemplates}
            esiTemplates={proposalEsiTemplates}
            proposalPdfTemplates={proposalPdfTemplates}
            experimentSafetyPdfTemplates={experimentSafetyPdfTemplates}
            fapReviewTemplates={fapReviewTemplates}
            technicalReviewTemplates={technicalReviewTemplates}
            loadingTemplates={!proposalTemplates || !proposalEsiTemplates}
            proposalWorkflows={proposalWorkflows}
            loadingProposalWorkflows={loadingProposalWorkflows}
            experimentWorkflows={experimentWorkflows}
            loadingExperimentWorkflows={loadingExperimentWorkflows}
            reloadExperimentWorkflows={reloadExperimentWorkflows}
          />
        </WizardStep>
        <WizardStep
          title="Reviews"
          validationSchema={
            !!call
              ? updateCallValidationSchemas[1]
              : createCallValidationSchemas[1]
          }
        >
          <CallReviewsInfo />
        </WizardStep>
        <WizardStep
          title="Notification and cycle"
          validationSchema={
            !!call
              ? updateCallValidationSchemas[2]
              : createCallValidationSchemas[2]
          }
        >
          <CallNotificationAndCycleInfo />
        </WizardStep>
      </Wizard>
    </>
  );
};

type CreateUpdateCallProps = {
  callId: number | null;
  close: (saved: boolean) => void;
};

const CreateUpdateCall = ({ callId, close }: CreateUpdateCallProps) => {
  const { data, loading } = useQuery(
    CreateUpdateCallQuery,
    { callId: callId ?? 0 },
    { skip: callId === null }
  );

  if (loading) {
    return <UOLoader />;
  }

  return <CallForm call={data?.call ?? null} close={close} />;
};

export default CreateUpdateCall;
