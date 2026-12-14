import Grid from '@mui/material/Grid';
import React, { useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

import CallFilter from 'components/common/proposalFilters/CallFilter';
import InstrumentFilter, {
  parseInstrumentQuery,
} from 'components/common/proposalFilters/InstrumentFilter';
import { Fap } from 'generated/sdk';
import { graphql } from 'gql';
import { useQuery } from 'hooks/common/useQuery';
import { FapProposals } from 'hooks/fap/useFapProposalsData';
import { useFapInstruments } from 'hooks/instrument/useFapInstruments';

import AssignmentsTable from '../AssignmentsTable';

const FapReviewersAndAssignmentsCallsQuery = graphql(`
  query FapReviewersAndAssignments_Calls($fapId: Int!) {
    calls(filter: { fapIds: [$fapId], isFapReviewEnded: false }) {
      id
      shortCode
    }
  }
`);

type FapReviewersAndAssignmentsProps = {
  /** Id of the Fap we are assigning members to */
  data: Fap;
  onFapUpdate: (fap: Fap) => void;
  fapProposals: FapProposals;
};

const FapReviewersAndAssignments = ({
  data: fapData,
  onFapUpdate,
  fapProposals,
}: FapReviewersAndAssignmentsProps) => {
  const { data: callsData, loading: loadingCalls } = useQuery(
    FapReviewersAndAssignmentsCallsQuery,
    { fapId: fapData.id }
  );
  const calls = useMemo(() => callsData?.calls ?? [], [callsData]);

  // NOTE: Default null means load all calls if nothing is selected
  const { loadingInstruments, instruments } = useFapInstruments(
    fapData.id,
    null
  );

  const [searchParams, setSearchParams] = useSearchParams();
  const call = searchParams.get('call');
  const instrument = searchParams.get('instrument');

  useEffect(() => {
    const currentCall = call ? parseInt(call) : null;

    // If the selected call is not valid, remove it from the URL
    if (call && !loadingCalls && !calls.find((c) => c.id === currentCall)) {
      setSearchParams((searchParams) => {
        searchParams.delete('call');

        return searchParams;
      });
    }
  }, [call, calls, loadingCalls, searchParams, setSearchParams]);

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
            shouldShowAll={true}
            callId={call ? +call : null}
          />
        </Grid>
        <Grid
          size={{
            sm: 3,
            xs: 12,
          }}
        >
          <InstrumentFilter
            instruments={instruments}
            isLoading={loadingInstruments}
            shouldShowAll={true}
            instrumentIds={parseInstrumentQuery(instrument) ?? undefined}
            data-cy="instrument-filter"
          />
        </Grid>
      </Grid>
      <AssignmentsTable
        fap={fapData}
        onAssignmentsUpdate={onFapUpdate}
        fapProposals={fapProposals}
        proposalView={false}
      />
    </>
  );
};

export default FapReviewersAndAssignments;
