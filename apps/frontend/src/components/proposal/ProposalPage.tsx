import React from 'react';
import { useSearchParams } from 'react-router-dom';

import { parseInstrumentQuery } from 'components/common/proposalFilters/InstrumentFilter';
import { parseStatusQuery } from 'components/common/proposalFilters/StatusFilter';
import { ProposalsFilter, WorkflowType } from 'generated/sdk';
import { graphql } from 'gql';
import { useQuery } from 'hooks/common/useQuery';
import { useInstrumentsMinimalData } from 'hooks/instrument/useInstrumentsMinimalData';
import { useStatusesData } from 'hooks/settings/useStatusesData';
import { StyledContainer, StyledPaper } from 'styles/StyledComponents';

import ProposalFilterBar, {
  questionaryFilterFromUrlQuery,
} from './ProposalFilterBar';
import ProposalTableOfficer from './ProposalTableOfficer';

const ProposalPageCallsQuery = graphql(`
  query ProposalPage_Calls {
    calls {
      id
      shortCode
      templateId
    }
  }
`);

export interface ProposalUrlQueryParams extends URLSearchParams {
  call?: string;
  instrument?: string;
  status?: string;
  reviewModal?: string;
  modalTab?: string;
  questionId?: string;
  proposalId?: string;
  compareOperator?: string;
  value?: string;
  dataType?: string;
}

export default function ProposalPage() {
  const [searchParams] = useSearchParams();

  const callId = searchParams.get('call');
  const instrumentId = searchParams.get('instrument');
  const proposalStatusId = searchParams.get('status');
  const questionId = searchParams.get('questionId');
  const proposalId = searchParams.get('proposalId');
  const compareOperator = searchParams.get('compareOperator');
  const value = searchParams.get('value');
  const dataType = searchParams.get('dataType');

  const [proposalFilter, setProposalFilter] = React.useState<ProposalsFilter>({
    callId: callId ? +callId : undefined,
    instrumentFilter: {
      instrumentIds: parseInstrumentQuery(instrumentId),
      showAllProposals: !instrumentId,
      showMultiInstrumentProposals: instrumentId === 'multi',
    },
    proposalStatusId: parseStatusQuery(proposalStatusId),
    referenceNumbers: proposalId ? [proposalId] : undefined,
    questionFilter: questionaryFilterFromUrlQuery({
      compareOperator,
      dataType,
      questionId,
      value,
    }),
  });
  const { data: callsData, loading: loadingCalls } = useQuery(
    ProposalPageCallsQuery
  );
  const { instruments, loadingInstruments } = useInstrumentsMinimalData();
  const {
    statuses: proposalStatuses,
    loadingStatuses: loadingProposalStatuses,
  } = useStatusesData(WorkflowType.PROPOSAL);

  return (
    <StyledContainer maxWidth={false}>
      <StyledPaper data-cy="officer-proposals-table">
        <ProposalFilterBar
          calls={{ data: callsData?.calls ?? [], isLoading: loadingCalls }}
          instruments={{
            data: instruments,
            isLoading: loadingInstruments,
          }}
          proposalStatuses={{
            data: proposalStatuses,
            isLoading: loadingProposalStatuses,
          }}
          setProposalFilter={setProposalFilter}
          filter={proposalFilter}
          hiddenStatuses={[]}
        />
        <ProposalTableOfficer
          proposalFilter={proposalFilter}
          setProposalFilter={setProposalFilter}
        />
      </StyledPaper>
    </StyledContainer>
  );
}
