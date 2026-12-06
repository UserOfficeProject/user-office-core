import EventIcon from '@mui/icons-material/Event';
import FolderOpenIcon from '@mui/icons-material/FolderOpen';
import InfoIcon from '@mui/icons-material/Info';
import React, { useContext } from 'react';

import ProposalTableInstrumentScientist from 'components/proposal/ProposalTableInstrumentScientist';
import ProposalTableOfficer from 'components/proposal/ProposalTableOfficer';
import ProposalTableReader from 'components/proposal/ProposalTableReader';
import ProposalTableUser from 'components/proposal/ProposalTableUser';
import UserUpcomingExperimentsTable from 'components/proposalBooking/UserUpcomingExperimentsTable';
import ProposalTableReviewer from 'components/review/ProposalTableReviewer';
import { FeatureContext } from 'context/FeatureContextProvider';
import { UserContext } from 'context/UserContextProvider';
import { PageName, UserRole, FeatureId } from 'generated/sdk';
import { useGetPageContents } from 'hooks/admin/useGetPageContent';
import { StyledContainer } from 'styles/StyledComponents';

import DashboardInfoSection from './DashboardInfoSection';
import DashboardSections, { DashboardSection } from './DashboardSections';

const getSections = (
  userRole: UserRole,
  isSchedulerEnabled: boolean
): DashboardSection[] => {
  switch (userRole) {
    case UserRole.USER: {
      const experiments: DashboardSection = {
        id: 'experiments',
        label: 'Experiments',
        icon: <EventIcon />,
        render: ({ canHideWhenEmpty }) => (
          <UserUpcomingExperimentsTable hideIfEmpty={canHideWhenEmpty} />
        ),
      };
      const proposals: DashboardSection = {
        id: 'proposals',
        label: 'Proposals',
        icon: <FolderOpenIcon />,
        render: () => <ProposalTableUser />,
      };

      return isSchedulerEnabled ? [experiments, proposals] : [proposals];
    }
    case UserRole.INSTRUMENT_SCIENTIST:
    case UserRole.INTERNAL_REVIEWER:
      return [
        {
          id: 'proposals',
          render: () => <ProposalTableInstrumentScientist />,
        },
      ];
    case UserRole.EXPERIMENT_SAFETY_REVIEWER:
    case UserRole.FAP_CHAIR:
    case UserRole.FAP_REVIEWER:
    case UserRole.FAP_SECRETARY:
      return [
        {
          id: 'proposals',
          render: () => <ProposalTableReviewer />,
        },
      ];
    case UserRole.PROPOSAL_READER:
      return [
        {
          id: 'proposals',
          render: () => <ProposalTableReader />,
        },
      ];
    default:
      return [
        {
          id: 'proposals',
          render: () => (
            <ProposalTableOfficer
              proposalFilter={{}}
              setProposalFilter={function (): void {
                throw new Error('Function not implemented.');
              }}
            />
          ),
        },
      ];
  }
};

export default function OverviewPage(props: { userRole: UserRole }) {
  const { currentRoleId } = useContext(UserContext);
  const [loadingContent, pageContent] = useGetPageContents(
    props.userRole === UserRole.USER ? PageName.HOMEPAGE : PageName.REVIEWPAGE,
    currentRoleId
  );
  const { featuresMap } = useContext(FeatureContext);
  const isSchedulerEnabled = featuresMap.get(FeatureId.SCHEDULER)?.isEnabled;
  const noticeContent = typeof pageContent === 'string' ? pageContent : '';

  const showPageContent =
    props.userRole !== UserRole.INSTRUMENT_SCIENTIST &&
    props.userRole !== UserRole.PROPOSAL_READER &&
    Object.values(UserRole).includes(props.userRole);

  const infoSection: DashboardSection | null =
    showPageContent && (loadingContent || !!noticeContent)
      ? {
          id: 'info',
          label: 'Info',
          icon: <InfoIcon />,
          render: () =>
            loadingContent ? (
              <div>Loading...</div>
            ) : (
              <DashboardInfoSection pageContent={noticeContent} />
            ),
        }
      : null;

  return (
    <StyledContainer maxWidth={false}>
      <DashboardSections
        sections={getSections(props.userRole, !!isSchedulerEnabled)}
        infoSection={infoSection}
      />
    </StyledContainer>
  );
}
