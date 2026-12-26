import Grid from '@mui/material/Grid';
import { DateTime } from 'luxon';
import React from 'react';
import { useSearchParams } from 'react-router-dom';

import {
  CallFilter,
  DateFilter,
  ExperimentSafetyStatusFilter,
  InstrumentFilter,
} from 'components/common/experimentFilters';
import { InstrumentMinimalFragment, Status } from 'generated/sdk';
import { Call } from 'gql/graphql';

import { ExperimentsFilter } from '../experiment/ExperimentsPage';

type ExperimentFilterBarProps = {
  calls?: {
    data: Pick<Call, 'id' | 'shortCode'>[];
    isLoading: boolean;
  };
  instruments?: { data: InstrumentMinimalFragment[]; isLoading: boolean };
  experimentStatuses?: { data: Status[]; isLoading: boolean };
  setExperimentFilter: (filter: ExperimentsFilter) => void;
  filter: ExperimentsFilter;
};

function ExperimentFilterBar({
  calls,
  instruments,
  experimentStatuses,
  setExperimentFilter,
  filter,
}: ExperimentFilterBarProps) {
  const [searchParams, setSearchParam] = useSearchParams();
  const experimentStartDate = searchParams.get('experimentStartDate');
  const experimentEndDate = searchParams.get('experimentEndDate');

  const handleOnChange = (
    format: string,
    experimentStartDate?: Date,
    experimentEndDate?: Date
  ) => {
    setSearchParam((searchParam) => {
      searchParam.delete('experimentStartDate');
      searchParam.delete('experimentEndDate');

      if (experimentStartDate) {
        searchParam.set(
          'experimentStartDate',
          DateTime.fromJSDate(experimentStartDate).toFormat(format)
        );
      }

      if (experimentEndDate) {
        searchParam.set(
          'experimentEndDate',
          DateTime.fromJSDate(experimentEndDate).toFormat(format)
        );
      }

      return searchParam;
    });

    // Update the filter with the new experimentStartDate and experimentEndDate
    setExperimentFilter({
      ...filter,
      experimentStartDate: experimentStartDate
        ? DateTime.fromJSDate(experimentStartDate)
        : undefined,
      experimentEndDate: experimentEndDate
        ? DateTime.fromJSDate(experimentEndDate)
        : undefined,
    });
  };

  return (
    <Grid container spacing={2}>
      <Grid
        size={{
          sm: 4,
          xs: 12,
        }}
      >
        <CallFilter
          callId={filter.callId as number}
          calls={calls?.data}
          isLoading={calls?.isLoading}
          shouldShowAll={true}
          onChange={(callId) => {
            setExperimentFilter({
              ...filter,
              callId,
            });
          }}
        />
      </Grid>
      <Grid
        size={{
          sm: 4,
          xs: 12,
        }}
      >
        <InstrumentFilter
          instrumentIds={
            filter.instrumentId ? [filter.instrumentId] : undefined
          }
          instruments={instruments?.data}
          isLoading={instruments?.isLoading}
          shouldShowAll={true}
          onChange={(instrumentFilterValue) => {
            const [selectedInstrumentId] =
              instrumentFilterValue.instrumentIds ?? [];
            setExperimentFilter({
              ...filter,
              instrumentId: selectedInstrumentId,
            });
          }}
        />
      </Grid>
      <Grid
        size={{
          sm: 4,
          xs: 12,
        }}
      >
        <ExperimentSafetyStatusFilter
          statusId={filter.experimentSafetyStatusId as number}
          statuses={experimentStatuses?.data}
          isLoading={experimentStatuses?.isLoading}
          shouldShowAll={true}
          hiddenStatuses={[]}
          onChange={(experimentSafetyStatusId: number) => {
            setExperimentFilter({
              ...filter,
              experimentSafetyStatusId,
            });
          }}
        />
      </Grid>
      <Grid size={12}>
        <DateFilter
          experimentStartDate={experimentStartDate ?? undefined}
          experimentEndDate={experimentEndDate ?? undefined}
          onChange={handleOnChange}
          data-cy="date-filter"
        />
      </Grid>
    </Grid>
  );
}

export default ExperimentFilterBar;
