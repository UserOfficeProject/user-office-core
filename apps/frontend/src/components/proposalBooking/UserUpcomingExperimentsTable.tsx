import { Column } from '@material-table/core';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import { TFunction } from 'i18next';
import React, { useState, ReactNode, useContext } from 'react';
import { useTranslation } from 'react-i18next';

import MaterialTable from 'components/common/MaterialTable';
import { useJoinWithInviteCodeToolbar } from 'components/proposal/JoinWithInviteCodeButton';
import { FeatureContext } from 'context/FeatureContextProvider';
import { FeatureId } from 'generated/sdk';
import { useFormattedDateTime } from 'hooks/admin/useFormattedDateTime';
import {
  UserExperiment,
  useUserExperiments,
} from 'hooks/experiment/useUserExperiments';
import { useActionButtons } from 'hooks/proposalBooking/useActionButtons';
import { tableIcons } from 'utils/materialIcons';
import { getFullUserName } from 'utils/user';

const columns: (
  t: TFunction<'translation', undefined>
) => Column<UserExperiment>[] = (t) => [
  { title: 'Experiment Number', field: 'experimentId' },
  { title: 'Proposal title', field: 'proposal.title' },
  { title: 'Proposal ID', field: 'proposal.proposalId' },
  { title: t('instrument') as string, field: 'instrument.name' },
  {
    title: 'Local contact',
    render: (rowData) => getFullUserName(rowData.localContact),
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

export default function UserUpcomingExperimentsTable({
  onInviteAccepted,
}: {
  onInviteAccepted?: () => void;
}) {
  const {
    loading: experimentsLoading,
    userExperiments,
    setUserExperiments,
  } = useUserExperiments({ notDraft: true, onlyUpcoming: true });
  const { toFormattedDateTime } = useFormattedDateTime({
    shouldUseTimeZone: true,
  });
  const { t } = useTranslation();

  const [modalContents, setModalContents] = useState<ReactNode>(null);

  const {
    formTeamAction,
    finishEsi,
    registerVisitAction,
    declareShipmentAction,
    giveFeedback,
  } = useActionButtons({
    openModal: (contents) => setModalContents(contents),
    closeModal: () => {
      setModalContents(null);
    },
    eventUpdated: (updatedExperiment) => {
      const updatedExperiments = userExperiments.map((experiment) =>
        experiment?.experimentPk === updatedExperiment?.experimentPk
          ? updatedExperiment
          : experiment
      );
      setUserExperiments(updatedExperiments);
    },
  });

  const { featuresMap } = useContext(FeatureContext);
  const isShipmentActionEnabled = !!featuresMap.get(FeatureId.SHIPPING)
    ?.isEnabled;
  const isEmailInviteEnabled = !!featuresMap.get(FeatureId.EMAIL_INVITE)
    ?.isEnabled;
  const alwaysShowTable = !!featuresMap.get(
    FeatureId.ALWAYS_SHOW_UPCOMING_EXPERIMENTS
  )?.isEnabled;

  const JoinExperimentToolbar = useJoinWithInviteCodeToolbar({
    enabled: isEmailInviteEnabled,
    title: 'Join experiment',
    dataCy: 'join-experiment-btn',
    onAccepted: () => onInviteAccepted?.(),
  });

  if (userExperiments.length === 0 && !alwaysShowTable) {
    return null;
  }

  const userExperimentsWithFormattedDates = userExperiments.map(
    (experiment) => ({
      ...experiment,
      startsAtFormatted: toFormattedDateTime(experiment.startsAt),
      endsAtFormatted: toFormattedDateTime(experiment.endsAt),
    })
  );

  return (
    <div data-cy="upcoming-experiments">
      <MaterialTable
        actions={[
          formTeamAction,
          finishEsi,
          registerVisitAction,
          ...(isShipmentActionEnabled ? [declareShipmentAction] : []),
          giveFeedback,
        ]}
        icons={tableIcons}
        title="Upcoming experiments"
        isLoading={experimentsLoading}
        columns={columns(t)}
        data={userExperimentsWithFormattedDates}
        localization={{
          body: {
            emptyDataSourceMessage: isEmailInviteEnabled
              ? 'No upcoming experiments. Have an invite code? Use Join experiment.'
              : 'No upcoming experiments',
          },
        }}
        components={
          JoinExperimentToolbar ? { Toolbar: JoinExperimentToolbar } : undefined
        }
        options={{
          search: false,
          padding: 'dense',
          emptyRowsWhenPaging: false,
          paging: false,
          actionsColumnIndex: -1,
        }}
      />
      <Dialog
        open={modalContents !== null}
        onClose={() => setModalContents(null)}
        maxWidth="md"
        fullWidth
      >
        <DialogContent>{modalContents}</DialogContent>
      </Dialog>
    </div>
  );
}
