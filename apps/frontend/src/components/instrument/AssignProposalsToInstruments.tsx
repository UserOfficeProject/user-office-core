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

type AssignProposalsToInstrumentsProps = {
  close: () => void;
  assignProposalsToInstruments: (
    instrument: InstrumentMinimalFragment[] | null,
    fapInstruments?: FapInstrumentInput[]
  ) => Promise<void>;
  callIds: number[];
  instrumentIds: (number | null)[];
  isFapEnabled?: boolean;
  fapInstruments?: (FapInstrument | null)[];
};

const AssignProposalsToInstruments = ({
  close,
  assignProposalsToInstruments,
  callIds,
  instrumentIds,
  isFapEnabled,
  fapInstruments,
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

  // Prefill the FAP of each already assigned instrument, so the user can
  // keep it as-is or change it in the same step.
  const initialValues: InstrumentAssignmentValues = {
    selectedInstrumentIds: uniqueInstrumentIds || null,
  };

  (uniqueInstrumentIds || []).forEach((instrumentId) => {
    initialValues[`selectedFapIds_${instrumentId}`] =
      fapInstruments?.find(
        (fapInstrument) => fapInstrument?.instrumentId === instrumentId
      )?.fapId || null;
  });

  return (
    <Container
      component="main"
      maxWidth="xs"
      data-cy="proposals-instrument-assignment"
    >
      <Formik
        initialValues={initialValues}
        onSubmit={async (values): Promise<void> => {
          const selectedInstrumentIds: number[] =
            values.selectedInstrumentIds || [];

          const selectedInstruments = instruments.filter((instrument) =>
            selectedInstrumentIds.includes(instrument.id)
          );

          const selectedFapInstruments: FapInstrumentInput[] = isFapEnabled
            ? selectedInstrumentIds.map((instrumentId) => ({
                instrumentId: instrumentId,
                fapId: values[`selectedFapIds_${instrumentId}`] ?? null,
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
              <Grid item xs={12}>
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
                      <Grid item xs={12} key={instrumentId}>
                        <FormikUIAutocomplete
                          name={`selectedFapIds_${instrumentId}`}
                          label={`Select ${t('FAP')} (optional)`}
                          loading={loadingFaps}
                          items={faps.map((fap) => ({
                            value: fap.id,
                            text: fap.code,
                          }))}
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

            {isFapEnabled && !!values.selectedInstrumentIds?.length && (
              <Alert severity="info">
                {`Leaving the ${t('fap')} selection empty keeps the ${t('fap')}
                currently assigned to the instrument (or the ${t('fap')} configured
                on the call).`}
              </Alert>
            )}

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

            {!values.selectedInstrumentIds?.length && (
              <Alert severity="warning" data-cy="remove-instrument-alert">
                {`Be aware that leaving ${i18n.format(
                  t('instrument'),
                  'lowercase'
                )} selection empty will remove
                assigned instrument from proposal/s.`}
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
