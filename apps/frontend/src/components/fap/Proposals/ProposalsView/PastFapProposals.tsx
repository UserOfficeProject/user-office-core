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
import { useFapProposalsData } from 'hooks/fap/useFapProposalsData';
import { useFapInstruments } from 'hooks/instrument/useFapInstruments';

import FapPastProposalsTable from './FapPastProposalsTable';

const PastFapProposalsCallsQuery = graphql(`
  query PastFapProposals_Calls($fapId: Int!) {
    calls(filter: { fapIds: [$fapId], isFapReviewEnded: true }) {
      id
      shortCode
    }
  }
`);

type PastFapProposalsProps = {
  /** Id of the Fap we are assigning members to */
  data: Fap;
  onFapUpdate: (fap: Fap) => void;
};

const PastFapProposals = ({
  data: fapData,
  onFapUpdate,
}: PastFapProposalsProps) => {
  const { data: callsData, loading: loadingCalls } = useQuery(
    PastFapProposalsCallsQuery,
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

  // Refetch fap proposals too keep more the commenly used current fap proposals in memory
  const { loadingFapProposals, FapProposalsData, setFapProposalsData } =
    useFapProposalsData(
      fapData.id,
      call ? parseInt(call) : null,
      instrument ? parseInt(instrument) : null,
      true // past flag set to true
    );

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
      <FapPastProposalsTable
        data={fapData}
        onAssignmentsUpdate={onFapUpdate}
        selectedCallId={call ? +call : null}
        selectedInstrumentId={instrument ? +instrument : null}
        fapProposals={{
          loadingFapProposals,
          FapProposalsData,
          setFapProposalsData,
        }}
      />
    </>
  );
};

export default PastFapProposals;
