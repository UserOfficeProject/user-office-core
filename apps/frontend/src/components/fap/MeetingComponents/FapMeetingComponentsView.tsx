import Grid from '@mui/material/Grid';
import React, { useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

import CallFilter from 'components/common/proposalFilters/CallFilter';
import { graphql } from 'gql';
import { useQuery } from 'hooks/common/useQuery';

import FapMeetingInstrumentsTable from './FapMeetingInstrumentsTable';

const FapMeetingComponentsViewCallsQuery = graphql(`
  query FapMeetingComponentsView_Calls($fapId: Int!) {
    calls(filter: { fapIds: [$fapId] }) {
      id
      shortCode
      allocationTimeUnit
    }
  }
`);

type FapMeetingComponentsViewProps = {
  fapId: number;
  code: string;
};

const FapMeetingComponentsView = ({
  fapId,
  code,
}: FapMeetingComponentsViewProps) => {
  const { data: callsData, loading: loadingCalls } = useQuery(
    FapMeetingComponentsViewCallsQuery,
    { fapId }
  );
  const calls = useMemo(() => callsData?.calls ?? [], [callsData]);

  const [searchParams, setSearchParams] = useSearchParams();

  const call = searchParams.get('call');
  useEffect(() => {
    if (calls.length && !call) {
      setSearchParams((searchParams) => {
        searchParams.set('call', calls[0].id.toString());

        return searchParams;
      });
    }
  }, [call, calls, setSearchParams]);

  const selectedCall = calls.find((c) => call && c.id === +call);

  return (
    <>
      <Grid container spacing={2}>
        <Grid
          size={{
            sm: 3,
            xs: 12,
          }}
        >
          <CallFilter
            calls={calls}
            isLoading={loadingCalls}
            callId={call ? +call : null}
          />
        </Grid>
      </Grid>
      {selectedCall ? (
        <FapMeetingInstrumentsTable
          fapId={fapId}
          selectedCall={selectedCall}
          code={code}
        />
      ) : null}
    </>
  );
};

export default FapMeetingComponentsView;
