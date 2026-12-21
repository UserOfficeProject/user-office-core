import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import React, { Fragment, useContext } from 'react';
import { useTranslation } from 'react-i18next';

import SimpleTabs from 'components/common/SimpleTabs';
import UOLoader from 'components/common/UOLoader';
import EventLogList from 'components/eventLog/EventLogList';
import ExternalReviews from 'components/fap/MeetingComponents/ProposalViewModal/ExternalReviews';
import FapMeetingDecision from 'components/fap/MeetingComponents/ProposalViewModal/FapMeetingDecision';
import GeneralInformation from 'components/proposal/GeneralInformation';
import ProposalAdmin, {
  AdministrationFormData,
} from 'components/proposal/ProposalAdmin';
import ProposalAdminReadOnly from 'components/proposal/ProposalAdminReadOnly';
import ProposalStatusQuestionnaires from 'components/statusQuestionnaire/ProposalStatusQuestionnaires';
import { UserContext } from 'context/UserContextProvider';
import {
  CoreTechnicalReviewFragment,
  InstrumentWithManagementTime,
  Review,
  TechnicalReview,
  UserRole,
} from 'generated/sdk';
import { useCheckAccess } from 'hooks/common/useCheckAccess';
import {
  ProposalDataTechnicalReview,
  useProposalData,
} from 'hooks/proposal/useProposalData';
import { useHasStatusQuestionnaires } from 'hooks/statusQuestionnaire/useHasStatusQuestionnaires';
import { getFullUserName } from 'utils/user';

import ProposalReviewContainer from './ProposalReviewContainer';
import ProposalTechnicalReviewerAssignment from './ProposalTechnicalReviewerAssignment';
import TechnicalReviewContainer from './TechnicalReviewContainer';
import TechnicalReviewQuestionaryReview from './TechnicalReviewQuestionaryReview';
import InternalReviews from '../internalReview/InternalReviews';

export enum PROPOSAL_MODAL_TAB_NAMES {
  PROPOSAL_INFORMATION = 'Proposal information',
  TECHNICAL_REVIEW = 'Technical reviews',
  REVIEWS = 'FAP reviews',
  ADMIN = 'Admin',
  GRADE = 'Grade',
  LOGS = 'Logs',
  STATUS_QUESTIONNAIRES = 'Status questionnaires',
}

type ProposalReviewContentProps = {
  tabNames: PROPOSAL_MODAL_TAB_NAMES[];
  proposalPk?: number | null;
  reviewId?: number | null;
  fapId?: number | null;
  fapSec?: number[] | null;
  isInsideModal?: boolean;
};

const ProposalReviewContent = ({
  proposalPk,
  tabNames: requestedTabNames,
  reviewId,
  fapId,
  fapSec: fapSecs,
  isInsideModal,
}: ProposalReviewContentProps) => {
  const { user } = useContext(UserContext);
  const isUserOfficer = useCheckAccess([UserRole.USER_OFFICER]);
  const isProposalReader = useCheckAccess([UserRole.PROPOSAL_READER]);
  const isInstrumentScientist = useCheckAccess([UserRole.INSTRUMENT_SCIENTIST]);
  const isInternalReviewer = useCheckAccess([UserRole.INTERNAL_REVIEWER]);
  const isFapSec = useCheckAccess([UserRole.FAP_SECRETARY]);
  const { proposalData, setProposalData, loading } =
    useProposalData(proposalPk);
  const { t } = useTranslation();
  const hasStatusQuestionnaires = useHasStatusQuestionnaires(proposalPk);

  // The status questionnaire tab is added wherever the proposal is shown,
  // once the current role has a questionnaire to answer or read
  const tabNames =
    hasStatusQuestionnaires &&
    !requestedTabNames.includes(PROPOSAL_MODAL_TAB_NAMES.STATUS_QUESTIONNAIRES)
      ? [...requestedTabNames, PROPOSAL_MODAL_TAB_NAMES.STATUS_QUESTIONNAIRES]
      : requestedTabNames;

  if (loading) {
    return <UOLoader style={{ marginLeft: '50%', marginTop: '100px' }} />;
  }

  if (!proposalData) {
    return (
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        <h2>Proposal not found</h2>
        <Button variant="text" onClick={() => console.log('Not implemented')}>
          Retry
        </Button>
      </Box>
    );
  }

  const ProposalInformationTab = (
    <GeneralInformation
      data={proposalData}
      onProposalChanged={(newProposal): void =>
        setProposalData({
          ...proposalData,
          ...newProposal,
          call: proposalData.call,
        })
      }
      canEditProposal={true}
    />
  );

  const getTechnicalReviewInstrument = (instrumentId: number) =>
    proposalData.instruments?.find(
      (instrument) => instrument?.id === instrumentId
    );

  const canEditAsFapSec =
    isFapSec && fapSecs && fapSecs.find((userId) => userId === user.id);

  const technicalReviewsContent = proposalData.technicalReviews.map(
    (technicalReview) => {
      const technicalReviewInstrument = getTechnicalReviewInstrument(
        technicalReview.instrumentId
      );

      const canEditAsInstrumentSci =
        isInstrumentScientist &&
        (technicalReview?.technicalReviewAssigneeId === user.id ||
          (technicalReviewInstrument?.scientists.some(
            (scientist) => scientist.id === user.id
          ) &&
            technicalReviewInstrument.multipleTechReviewsEnabled));

      return isUserOfficer ||
        isFapSec ||
        canEditAsFapSec ||
        canEditAsInstrumentSci ||
        isInternalReviewer ? (
        <Fragment key={technicalReview.id}>
          {!!technicalReview && (
            <InternalReviews
              technicalReviewId={technicalReview.id}
              technicalReviewSubmitted={technicalReview.submitted}
            />
          )}
          {!!technicalReviewInstrument && !canEditAsFapSec && !isFapSec && (
            <ProposalTechnicalReviewerAssignment
              technicalReview={technicalReview}
              instrument={technicalReviewInstrument}
              onTechnicalReviewUpdated={(
                updatedTechnicalReview: ProposalDataTechnicalReview
              ) => {
                setProposalData({
                  ...proposalData,
                  technicalReviews:
                    proposalData.technicalReviews.map((tReview) =>
                      updatedTechnicalReview.id === tReview.id
                        ? updatedTechnicalReview
                        : tReview
                    ) || [],
                });
              }}
            />
          )}
          <Paper
            elevation={1}
            sx={(theme) => ({
              padding: theme.spacing(2),
              marginTop: 0,
              marginBottom: theme.spacing(2),
            })}
          >
            <Typography
              variant="h6"
              data-cy="reviewed-by-info"
              component="h2"
              gutterBottom
            >
              {`Reviewed by ${getFullUserName(technicalReview.technicalReviewAssignee)}`}
            </Typography>
            <TechnicalReviewContainer
              technicalReview={technicalReview}
              technicalReviewUpdated={(
                data: CoreTechnicalReviewFragment | null | undefined
              ) =>
                setProposalData({
                  ...proposalData,
                  technicalReviews:
                    proposalData.technicalReviews.map((technicalReview) => {
                      if (technicalReview.id === data?.id) {
                        return { ...technicalReview, ...data };
                      } else {
                        return {
                          ...technicalReview,
                        };
                      }
                    }) || null,
                })
              }
            ></TechnicalReviewContainer>
          </Paper>
        </Fragment>
      ) : (
        <TechnicalReviewQuestionaryReview
          data={technicalReview as TechnicalReview}
        />
      );
    }
  );

  const TechnicalReviewTab = proposalData.technicalReviews.length ? (
    proposalData.technicalReviews.length > 1 ? (
      <SimpleTabs
        orientation="vertical"
        isInsideModal={isInsideModal}
        tabNames={
          proposalData.technicalReviews?.map(
            (technicalReview) =>
              getTechnicalReviewInstrument(technicalReview.instrumentId)
                ?.name || 'None'
          ) || []
        }
      >
        {technicalReviewsContent as React.ReactNode[]}
      </SimpleTabs>
    ) : (
      technicalReviewsContent
    )
  ) : (
    <div>No technical reviews found for the selected proposal</div>
  );

  const GradeTab = reviewId && (
    <ProposalReviewContainer fapId={fapId} reviewId={reviewId} />
  );

  const AllProposalReviewsTab = (isUserOfficer || isProposalReader) && (
    <>
      <ExternalReviews
        reviews={proposalData.reviews as Review[]}
        faps={proposalData.faps}
      />
      <FapMeetingDecision
        fapMeetingDecisions={proposalData.fapMeetingDecisions}
        faps={proposalData.faps}
        instruments={proposalData.instruments}
      />
    </>
  );

  const ProposalAdminTab =
    (isUserOfficer || isInstrumentScientist || isProposalReader) &&
    (isUserOfficer || isInstrumentScientist ? (
      <ProposalAdmin
        data={proposalData}
        setAdministration={(data: AdministrationFormData) =>
          setProposalData({
            ...proposalData,
            ...data,
            instruments:
              proposalData.instruments?.map((instrument) => ({
                ...(instrument as InstrumentWithManagementTime),
                managementTimeAllocation:
                  data.managementTimeAllocations?.find(
                    (item) => item.instrumentId === instrument?.id
                  )?.value ?? null,
              })) || [],
          })
        }
      />
    ) : (
      <ProposalAdminReadOnly data={proposalData} />
    ));

  const EventLogsTab = (isUserOfficer || isProposalReader) && (
    <EventLogList
      changedObjectId={proposalData.primaryKey}
      eventType="PROPOSAL"
    />
  );

  const tabsContent = tabNames.map((tab, index) => {
    switch (tab) {
      case PROPOSAL_MODAL_TAB_NAMES.PROPOSAL_INFORMATION:
        return <Fragment key={index}>{ProposalInformationTab}</Fragment>;
      case PROPOSAL_MODAL_TAB_NAMES.TECHNICAL_REVIEW:
        return <Fragment key={index}>{TechnicalReviewTab}</Fragment>;
      case PROPOSAL_MODAL_TAB_NAMES.REVIEWS:
        return <Fragment key={index}>{AllProposalReviewsTab}</Fragment>;
      case PROPOSAL_MODAL_TAB_NAMES.ADMIN:
        return <Fragment key={index}>{ProposalAdminTab}</Fragment>;
      case PROPOSAL_MODAL_TAB_NAMES.LOGS:
        return <Fragment key={index}>{EventLogsTab}</Fragment>;
      case PROPOSAL_MODAL_TAB_NAMES.GRADE:
        return <Fragment key={index}>{GradeTab}</Fragment>;
      case PROPOSAL_MODAL_TAB_NAMES.STATUS_QUESTIONNAIRES:
        return (
          <Fragment key={index}>
            <ProposalStatusQuestionnaires
              proposalPk={proposalData.primaryKey}
            />
          </Fragment>
        );
      default:
        return null;
    }
  });

  return (
    <>
      {tabNames.length > 1 ? (
        <SimpleTabs
          tabNames={tabNames.map((name) => t(name))}
          isInsideModal={isInsideModal}
          data-cy="proposal-review-tabs"
        >
          {tabsContent}
        </SimpleTabs>
      ) : (
        <>{tabsContent}</>
      )}
    </>
  );
};

export default ProposalReviewContent;
