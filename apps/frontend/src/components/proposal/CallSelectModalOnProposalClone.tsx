import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Grid from '@mui/material/Grid';
import Typography from '@mui/material/Typography';
import { Form, Formik, Field } from 'formik';
import React, { ChangeEvent, useState } from 'react';
import * as yup from 'yup';

import FormikUIAutocomplete from 'components/common/FormikUIAutocomplete';
import CheckboxWithLabel from 'components/common/FormikUICheckboxWithLabel';
import { graphql } from 'gql';
import { Call } from 'gql/graphql';
import { useQuery } from 'hooks/common/useQuery';

const CallSelectModalOnProposalsCloneCallsQuery = graphql(`
  query CallSelectModalOnProposalsClone_Calls($filter: CallsFilter) {
    calls(filter: $filter) {
      id
      shortCode
    }
  }
`);

const callSelectModalOnProposalsCloneValidationSchema = yup.object().shape({
  selectedCallId: yup.number().required('You must select active call'),
});

type CallSelectModalOnProposalsCloneProps = {
  close: () => void;
  cloneProposalsToCall: (call: Pick<Call, 'id'>) => Promise<void>;
  isUserOfficeView: boolean;
};

const CallSelectModalOnProposalsClone = ({
  close,
  cloneProposalsToCall,
  isUserOfficeView,
}: CallSelectModalOnProposalsCloneProps) => {
  const standardProposalsFilter = {
    isActive: true,
    isActiveInternal: true,
    isEnded: false,
  };
  const allProposalsFilter = {
    isActive: true,
  };

  const [showAllCalls, setShowAllCalls] = useState(false);
  const { data: callsData, loading: loadingCalls } = useQuery(
    CallSelectModalOnProposalsCloneCallsQuery,
    { filter: showAllCalls ? allProposalsFilter : standardProposalsFilter }
  );
  const calls = callsData?.calls ?? [];

  return (
    <Container component="main" maxWidth="xs">
      <Formik
        initialValues={{
          selectedCallId: null,
          showAllCalls: false,
        }}
        onSubmit={async (values, actions): Promise<void> => {
          const selectedCall = calls.find(
            (call) => call.id === values.selectedCallId
          );

          if (!selectedCall) {
            actions.setFieldError('selectedCallId', 'Required');

            return;
          }

          await cloneProposalsToCall(selectedCall);
          close();
        }}
        validationSchema={callSelectModalOnProposalsCloneValidationSchema}
      >
        {({ isSubmitting, handleChange }) => (
          <Form>
            <Typography
              variant="h6"
              component="h1"
              sx={{
                fontSize: '18px',
                padding: '22px 0 0',
              }}
            >
              Clone proposal/s to call. You will need to review the proposal
              before it is submitted.
            </Typography>

            <Grid container spacing={3}>
              <Grid size={12}>
                <FormikUIAutocomplete
                  name="selectedCallId"
                  label="Select call"
                  items={calls.map((call) => ({
                    value: call.id,
                    text: call.shortCode,
                  }))}
                  loading={loadingCalls}
                  required
                  data-cy="call-selection"
                />
              </Grid>
            </Grid>
            <Button
              type="submit"
              fullWidth
              sx={(theme) => ({
                margin: theme.spacing(3, 0, 2),
              })}
              disabled={isSubmitting}
              data-cy="submit"
            >
              Clone to call
            </Button>

            {isUserOfficeView && (
              <Field
                name="showAllCalls"
                component={CheckboxWithLabel}
                type="checkbox"
                Label={{
                  label: `Include finished calls`,
                }}
                onChange={(e: ChangeEvent<HTMLInputElement>) => {
                  handleChange(e);
                  setShowAllCalls(e.target.checked);
                }}
              />
            )}
          </Form>
        )}
      </Formik>
    </Container>
  );
};

export default CallSelectModalOnProposalsClone;
