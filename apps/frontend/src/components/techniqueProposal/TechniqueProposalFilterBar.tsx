import Grid from '@mui/material/Grid';
import React from 'react';

import CallFilter from 'components/common/proposalFilters/CallFilter';
import DateFilter from 'components/common/proposalFilters/DateFilter';
import InstrumentFilter, {
  getInstrumentFilterIds,
} from 'components/common/proposalFilters/InstrumentFilter';
import ProposalStatusFilter from 'components/common/proposalFilters/StatusFilter';
import TechniqueFilter from 'components/common/proposalFilters/TechniqueFilter';
import {
  InstrumentMinimalFragment,
  TechniqueMinimalFragment,
  ProposalsFilter,
  Status,
} from 'generated/sdk';
import { Call } from 'gql/graphql';

type ProposalFilterBarProps = {
  calls?: { data: Pick<Call, 'id' | 'shortCode'>[]; isLoading: boolean };
  instruments?: { data: InstrumentMinimalFragment[]; isLoading: boolean };
  techniques?: { data: TechniqueMinimalFragment[]; isLoading: boolean };
  proposalStatuses?: { data: Status[]; isLoading: boolean };
  handleFilterChange: (filter: ProposalsFilter) => void;
  filter: ProposalsFilter;
};

const TechniqueProposalFilterBar = ({
  calls,
  instruments,
  techniques,
  proposalStatuses,
  handleFilterChange,
  filter,
}: ProposalFilterBarProps) => {
  return (
    <Grid container spacing={2}>
      <Grid
        size={{
          sm: 3,
          xs: 12,
        }}
      >
        <CallFilter
          callId={filter.callId as number}
          calls={calls?.data}
          isLoading={calls?.isLoading}
          shouldShowAll={true}
          onChange={(callId) => {
            handleFilterChange({
              ...filter,
              callId,
            });
          }}
        />
      </Grid>
      <Grid
        size={{
          sm: 3,
          xs: 12,
        }}
      >
        <TechniqueFilter
          techniqueId={filter.techniqueFilter?.techniqueId}
          showMultiTechniqueProposals={
            filter.techniqueFilter?.showMultiTechniqueProposals
          }
          techniques={techniques?.data}
          isLoading={techniques?.isLoading}
          shouldShowAll={true}
          onChange={(techniqueFilterValue) => {
            handleFilterChange({
              ...filter,
              techniqueFilter: techniqueFilterValue,
            });
          }}
        />
      </Grid>
      <Grid
        size={{
          sm: 3,
          xs: 12,
        }}
      >
        <InstrumentFilter
          instrumentIds={getInstrumentFilterIds(filter.instrumentFilter)}
          showMultiInstrumentProposals={
            filter.instrumentFilter?.showMultiInstrumentProposals
          }
          instruments={instruments?.data}
          isLoading={instruments?.isLoading}
          shouldShowAll={true}
          onChange={(instrumentFilterValue) => {
            handleFilterChange({
              ...filter,
              instrumentFilter: instrumentFilterValue,
            });
          }}
        />
      </Grid>
      <Grid
        size={{
          sm: 3,
          xs: 12,
        }}
      >
        <ProposalStatusFilter
          statusId={filter.proposalStatusId ?? undefined}
          statuses={proposalStatuses?.data}
          isLoading={proposalStatuses?.isLoading}
          shouldShowAll={true}
          hiddenStatuses={filter.excludeProposalStatusIds ?? []}
          onChange={(proposalStatusId) => {
            handleFilterChange({
              ...filter,
              proposalStatusId,
            });
          }}
        />
      </Grid>
      <Grid
        size={{
          sm: 5,
          xs: 12,
        }}
      >
        <Grid size={12}>
          <DateFilter
            from={filter.dateFilter?.from}
            to={filter.dateFilter?.to}
            onChange={(dateFilterValue) => {
              handleFilterChange({
                ...filter,
                dateFilter: dateFilterValue,
              });
            }}
            data-cy="date-filter"
          />
        </Grid>
      </Grid>
    </Grid>
  );
};

export default TechniqueProposalFilterBar;
