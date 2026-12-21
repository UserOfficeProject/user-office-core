import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Grid from '@mui/material/Grid';
import InputAdornment from '@mui/material/InputAdornment';
import Typography from '@mui/material/Typography';
import { Form, Formik } from 'formik';
import React, { useContext } from 'react';
import { useTranslation } from 'react-i18next';

import i18n from 'i18n';

import FormikUIAutocomplete from 'components/common/FormikUIAutocomplete';
import { UserContext } from 'context/UserContextProvider';
import {
  FapInstrument,
  FapInstrumentInput,
  InstrumentMinimalFragment,
  UserRole,
} from 'generated/sdk';
import { useFapsData } from 'hooks/fap/useFapsData';
import { useInstrumentsMinimalData } from 'hooks/instrument/useInstrumentsMinimalData';
import { getUniqueArray } from 'utils/helperFunctions';

type InstrumentAssignmentValues = {
  selectedInstrumentIds: number[] | null;
} & {
  [key: `selectedFapIds_${number}`]: number | null;
};

const DEFAULT_FAP_ID = 0;
const NO_FAP_ID = -1;

type AssignProposalsToInstrumentsProps = {
  close: () => void;
  assignProposalsToInstruments: (
    instrument: InstrumentMinimalFragment[] | null,
    fapInstruments?: FapInstrumentInput[]
  ) => Promise<void>;
  callIds: number[];
  instrumentIds: (number | null)[];
  isFapEnabled?: boolean;
  proposalFapInstruments?: (FapInstrument | null)[][];
};

const AssignProposalsToInstruments = ({
  close,
  assignProposalsToInstruments,
  callIds,
  instrumentIds,
  isFapEnabled,
  proposalFapInstruments,
}: AssignProposalsToInstrumentsProps) => {
  const { t } = useTranslation();
  const { currentRole } = useContext(UserContext);

  const { instruments, loadingInstruments } =
    useInstrumentsMinimalData(callIds);

  const { faps, loadingFaps } = useFapsData({
    filter: '',
    active: true,
    role: currentRole as UserRole,
  });

  const uniqueInstrumentIds = getUniqueArray(instrumentIds);

  // The selected proposals can have a different FAP on the same instrument, so
  // collect them all per instrument to describe what the default keeps.
  const fapIdsByInstrument = new Map<number, number[]>();

  (proposalFapInstruments || []).forEach((proposalFapInstrument) =>
    proposalFapInstrument.forEach((fapInstrument) => {
      const fapId = fapInstrument?.fapId;
      const instrumentId = fapInstrument?.instrumentId;

      if (!fapId || !instrumentId) {
        return;
      }

      const currentFapIds = fapIdsByInstrument.get(instrumentId) || [];

      if (!currentFapIds.includes(fapId)) {
        currentFapIds.push(fapId);
        fapIdsByInstrument.set(instrumentId, currentFapIds);
      }
    })
  );

  // Names of the FAPs that are kept when nothing is chosen. The list is capped
  // to keep the option readable when many proposals are selected.
  const getKeptFapNames = (instrumentId: number) => {
    const fapCodes = (fapIdsByInstrument.get(instrumentId) || [])
      .map((fapId) => faps.find((fap) => fap.id === fapId)?.code)
      .filter((code): code is string => !!code);

    if (!fapCodes.length) {
      return '';
    }

    const shownFapCodes = fapCodes.slice(0, 2).join(', ');

    return ` (${fapCodes.length > 2 ? `${shownFapCodes} +${fapCodes.length - 2}` : shownFapCodes})`;
  };

  const fapFieldInstrumentIds = getUniqueArray([
    ...uniqueInstrumentIds,
    ...instruments.map((instrument) => instrument.id),
  ]);

  const initialValues: InstrumentAssignmentValues = {
    selectedInstrumentIds: uniqueInstrumentIds || null,
  };

  fapFieldInstrumentIds.forEach((instrumentId) => {
    const assignedFapIds = fapIdsByInstrument.get(instrumentId) || [];

    initialValues[`selectedFapIds_${instrumentId}`] =
      assignedFapIds.length === 1 &&
      faps.some((fap) => fap.id === assignedFapIds[0])
        ? assignedFapIds[0]
        : DEFAULT_FAP_ID;
  });

  return (
    <Container
      component="main"
      maxWidth="xs"
      data-cy="proposals-instrument-assignment"
    >
      <Formik
        initialValues={initialValues}
        enableReinitialize
        onSubmit={async (values): Promise<void> => {
          const selectedInstrumentIds: number[] =
            values.selectedInstrumentIds || [];

          const selectedInstruments = instruments.filter((instrument) =>
            selectedInstrumentIds.includes(instrument.id)
          );

          const selectedFapInstruments: FapInstrumentInput[] = isFapEnabled
            ? selectedInstrumentIds
                .map((instrumentId) => ({
                  instrumentId: instrumentId,
                  selectedFapId: values[`selectedFapIds_${instrumentId}`],
                }))
                .filter(
                  ({ selectedFapId }) =>
                    !!selectedFapId && selectedFapId !== DEFAULT_FAP_ID
                )
                .map(({ instrumentId, selectedFapId }) => ({
                  instrumentId: instrumentId,
                  fapId: selectedFapId === NO_FAP_ID ? null : selectedFapId,
                }))
            : [];

          await assignProposalsToInstruments(
            selectedInstruments.length ? selectedInstruments : null,
            selectedFapInstruments
          );
          close();
        }}
      >
        {({ isSubmitting, values }) => (
          <Form>
            <Typography variant="h6" component="h1">
              {`Assign proposal/s to ${i18n.format(
                t('instrument'),
                'lowercase'
              )}`}
            </Typography>

            <Grid container spacing={3}>
              <Grid size={12}>
                <FormikUIAutocomplete
                  name="selectedInstrumentIds"
                  label="Select instruments"
                  loading={loadingInstruments}
                  multiple={true}
                  items={instruments.map((instrument) => ({
                    value: instrument.id,
                    text: instrument.name,
                  }))}
                  disabled={isSubmitting}
                  noOptionsText={
                    'No ' +
                    i18n.format(
                      i18n.format(t('instrument'), 'plural'),
                      'lowercase'
                    )
                  }
                  data-cy="instrument-selection"
                />
              </Grid>

              {isFapEnabled &&
                (values.selectedInstrumentIds || []).map(
                  (instrumentId: number | null) => {
                    const instrument = instruments.find(
                      (i) => i.id === instrumentId
                    );

                    return (
                      <Grid size={12} key={instrumentId}>
                        <FormikUIAutocomplete
                          name={`selectedFapIds_${instrumentId}`}
                          label={`Select ${t('FAP')}`}
                          loading={loadingFaps}
                          items={[
                            {
                              value: DEFAULT_FAP_ID,
                              text: `Default${instrumentId ? getKeptFapNames(instrumentId) : ''}`,
                            },
                            {
                              value: NO_FAP_ID,
                              text: `No ${t('fap')} assigned`,
                            },
                            ...faps.map((fap) => ({
                              value: fap.id,
                              text: fap.code,
                            })),
                          ]}
                          InputProps={{
                            startAdornment: (
                              <InputAdornment position="start">
                                {instrument?.name}:
                              </InputAdornment>
                            ),
                          }}
                          disabled={isSubmitting}
                          noOptionsText={`No ${t('FAP', 'plural')}`}
                          data-cy="fap-selection"
                        />
                      </Grid>
                    );
                  }
                )}
            </Grid>

            <Alert severity="error" data-cy="remove-instrument-alert">
              {`Removing instruments from proposals with `}
              <strong>{'technical reviews'}</strong>
              {', '}
              <strong>{`${t('fap')} reviews`}</strong>
              {' or '}
              <strong>{'management time allocation'}</strong>
              {' will permanently delete the corresponding data. '}
              <strong>{`This action is irreversible.`}</strong>
            </Alert>

            {isFapEnabled &&
              (values.selectedInstrumentIds || []).some(
                (instrumentId) =>
                  instrumentId !== null &&
                  values[`selectedFapIds_${instrumentId}`] === NO_FAP_ID &&
                  !!fapIdsByInstrument.get(instrumentId)?.length
              ) && (
                <Alert severity="error" data-cy="remove-fap-alert">
                  {`Selecting no ${t('fap')} removes the ${t('fap')} from the selected proposal/s and permanently deletes the ${t('fap')} reviews of it. `}
                  <strong>{'This action is irreversible.'}</strong>
                </Alert>
              )}

            <Button
              type="submit"
              fullWidth
              sx={{
                marginTop: (theme) => theme.spacing(3),
              }}
              disabled={isSubmitting || loadingInstruments}
              data-cy="submit-assign-remove-instrument"
            >
              Save
            </Button>
          </Form>
        )}
      </Formik>
    </Container>
  );
};

// NOTE: This comparison is done to prevent component re-rendering on modal close
export default React.memo(
  AssignProposalsToInstruments,
  (prevProps, nextProps) =>
    JSON.stringify(prevProps.callIds) === JSON.stringify(nextProps.callIds)
);
