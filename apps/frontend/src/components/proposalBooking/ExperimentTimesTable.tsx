import { Column, Options } from '@material-table/core';
import Visibility from '@mui/icons-material/Visibility';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import { TFunction } from 'i18next';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';

import MaterialTable from 'components/common/MaterialTable';
import { useFormattedDateTime } from 'hooks/admin/useFormattedDateTime';
import { UserExperiment } from 'hooks/experiment/useUserExperiments';
import { tableIcons } from 'utils/materialIcons';
import { getFullUserName } from 'utils/user';

import ExperimentReviewContent, {
  EXPERIMENT_MODAL_TAB_NAMES,
} from '../experiment/ExperimentReviewContent';
import ExperimentReviewModal from '../experiment/ExperimentReviewModal';

type ExperimentTimesTableProps = {
  title: string;
  isLoading: boolean;
  experiments: UserExperiment[];
  options?: Partial<Options<UserExperiment>>;
};

const RowActionButtons = ({
  experiment,
  setSelectedExperiment,
}: {
  experiment: UserExperiment;
  setSelectedExperiment: (experiment: UserExperiment) => void;
}) => {
  const [, setSearchParams] = useSearchParams();

  return (
    <Tooltip title="View Experiment">
      <IconButton
        data-cy="view-experiment-user"
        onClick={() => {
          setSelectedExperiment(experiment);
          setSearchParams((searchParams) => {
            searchParams.set('experiment', experiment.experimentPk.toString());

            return searchParams;
          });
        }}
      >
        <Visibility />
      </IconButton>
    </Tooltip>
  );
};

export default function ExperimentsTimesTable({
  title,
  isLoading,
  experiments,
  options,
}: ExperimentTimesTableProps) {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedExperimentPk = searchParams.get('experiment');
  const parsedExperimentPk =
    selectedExperimentPk !== null ? parseInt(selectedExperimentPk) : NaN;
  const [selectedExperiment, setSelectedExperiment] =
    useState<UserExperiment>();
  const experimentPkFromUrl = Number.isInteger(parsedExperimentPk)
    ? parsedExperimentPk
    : null;
  const { toFormattedDateTime } = useFormattedDateTime({
    shouldUseTimeZone: true,
  });

  const experimentReviewTabs = [
    EXPERIMENT_MODAL_TAB_NAMES.EXPERIMENT_INFORMATION,
    EXPERIMENT_MODAL_TAB_NAMES.PROPOSAL_INFORMATION,
    EXPERIMENT_MODAL_TAB_NAMES.VISIT,
    EXPERIMENT_MODAL_TAB_NAMES.NOTES_FIELD,
  ];

  const experimentsWithFormattedDates = experiments.map((event) => ({
    ...event,
    experimentId: event.experimentId,
    startsAtFormatted: toFormattedDateTime(event.startsAt),
    endsAtFormatted: toFormattedDateTime(event.endsAt),
    localContactFormatted: getFullUserName(event.localContact),
  }));

  const columns: (
    t: TFunction<'translation', undefined>
  ) => Column<UserExperiment>[] = (t) => [
    {
      title: 'Actions',
      cellStyle: { padding: 0 },
      sorting: false,
      removable: false,
      field: 'rowActionButtons',
      render: (rowData: UserExperiment) => (
        <RowActionButtons
          experiment={rowData}
          setSelectedExperiment={setSelectedExperiment}
        />
      ),
    },
    { title: 'Proposal title', field: 'proposal.title' },
    { title: 'Proposal ID', field: 'proposal.proposalId' },
    { title: 'Experiment Number', field: 'experimentId' },
    { title: t('instrument') as string, field: 'instrument.name' },
    {
      title: 'Local contact',
      field: 'localContactFormatted',
    },
    {
      title: 'Starts at',
      field: 'startsAtFormatted',
    },
    {
      title: 'Ends at',
      field: 'endsAtFormatted',
    },
  ];

  // the experiment can live outside the currently loaded page of results (e.g. a
  // deep link), in which case ExperimentReviewContent fetches it by primary key
  const experimentPkToReview =
    selectedExperiment?.experimentPk ?? experimentPkFromUrl;

  return (
    <div>
      <MaterialTable
        icons={tableIcons}
        title={title}
        isLoading={isLoading}
        columns={columns(t)}
        data={experimentsWithFormattedDates}
        options={{
          search: false,
          padding: 'dense',
          emptyRowsWhenPaging: false,
          paging: false,
          ...options,
        }}
      />
      {experimentPkToReview !== null && (
        <ExperimentReviewModal
          title={
            selectedExperiment
              ? `View Experiment: ${selectedExperiment.experimentId} - (${toFormattedDateTime(selectedExperiment.startsAt)} - ${toFormattedDateTime(selectedExperiment.endsAt)})`
              : 'View Experiment'
          }
          modalOpen={true}
          handleClose={() => {
            setSelectedExperiment(undefined);
            setSearchParams((searchParams) => {
              searchParams.delete('experiment');

              return searchParams;
            });
          }}
        >
          <ExperimentReviewContent
            experimentPk={experimentPkToReview}
            tabNames={experimentReviewTabs}
            isUserOfficeView={false}
            isInsideModal={true}
          />
        </ExperimentReviewModal>
      )}
    </div>
  );
}
