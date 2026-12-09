import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Grid from '@mui/material/Grid';
import { useTheme } from '@mui/material/styles';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { FieldArray, Form, Formik } from 'formik';
import React, { useMemo, useState } from 'react';
import * as yup from 'yup';

import ErrorMessage from 'components/common/ErrorMessage';
import UOLoader from 'components/common/UOLoader';
import { Event, WorkflowType } from 'generated/sdk';
import { useEventsData } from 'hooks/settings/useEventsData';
import { BOLD_TEXT_STYLE } from 'utils/helperFunctions';

const setStatusChangingEventsOnConnectionValidationSchema = yup.object().shape({
  selectedStatusChangingEvents: yup
    .array()
    .of(yup.string())
    .min(1, 'You must select at least one event')
    .required('You must select at least one event'),
});

type SetStatusChangingEventsOnConnectionProps = {
  setStatusChangingEventsOnConnection: (statusChangingEvents: string[]) => void;
  deleteWorkflowConnection: () => void;
  onClose: () => void;
  statusChangingEvents?: Event[];
  statusName?: string;
  isLoading: boolean;
  entityType: WorkflowType;
};

const SetStatusChangingEventsOnConnection = ({
  statusChangingEvents,
  setStatusChangingEventsOnConnection,
  deleteWorkflowConnection,
  onClose,
  statusName,
  isLoading,
  entityType,
}: SetStatusChangingEventsOnConnectionProps) => {
  const theme = useTheme();
  const { events, loadingEvents } = useEventsData(entityType);
  const [filter, setFilter] = useState('');

  const filteredEvents = useMemo(() => {
    const query = filter.trim().toLowerCase();

    if (!query) {
      return events;
    }

    return events.filter(
      (event) =>
        event.name.toLowerCase().includes(query) ||
        event.description?.toLowerCase().includes(query)
    );
  }, [events, filter]);

  const initialValues: {
    selectedStatusChangingEvents: Event[];
  } = {
    selectedStatusChangingEvents: statusChangingEvents || [],
  };

  const deleteClickHandler = () => {
    deleteWorkflowConnection();
    onClose();
  };

  return (
    <Formik
      initialValues={initialValues}
      onSubmit={async (values): Promise<void> => {
        setStatusChangingEventsOnConnection(
          values.selectedStatusChangingEvents
        );
      }}
      validationSchema={setStatusChangingEventsOnConnectionValidationSchema}
    >
      {({ isSubmitting, values }) => (
        <Form>
          <Typography
            sx={{
              fontSize: '20px',
              padding: '22px 0 0',
              '& .statusName': BOLD_TEXT_STYLE,
            }}
          >
            Events that will trigger the change to{' '}
            <span className="statusName">{statusName}</span> status
          </Typography>

          <TextField
            id="status-changing-events-filter"
            label="Filter events"
            type="search"
            variant="standard"
            fullWidth
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
              }
            }}
            slotProps={{
              htmlInput: { 'data-cy': 'status-changing-events-filter' },
            }}
            sx={{ marginTop: 1 }}
          />

          <Grid
            container
            spacing={1}
            data-cy="status-changing-events-list"
            sx={{
              minHeight: 'auto',
              maxHeight: 'calc(100vh - 387px)',
              [theme.breakpoints.only('sm')]: {
                maxHeight: 'calc(100vh - 417px)',
              },
              [theme.breakpoints.only('xs')]: {
                maxHeight: 'calc(100vh - 547px)',
              },
              overflowY: 'auto',
              overflowX: 'hidden',
              marginTop: '10px',
            }}
          >
            {loadingEvents ? (
              <UOLoader style={{ marginLeft: '50%', marginTop: '100px' }} />
            ) : filteredEvents.length === 0 ? (
              <Grid size={{ xs: 12 }}>
                <Typography
                  color="text.secondary"
                  data-cy="status-changing-events-no-match"
                >
                  No events match
                </Typography>
              </Grid>
            ) : (
              <FieldArray
                name="selectedStatusChangingEvents"
                render={(arrayHelpers) => (
                  <>
                    {filteredEvents.map((event) => (
                      <Grid
                        key={event.name}
                        size={{
                          sm: 6,
                        }}
                      >
                        <FormControlLabel
                          control={
                            <Checkbox
                              id={event.name}
                              name="selectedStatusChangingEvents"
                              value={event.name}
                              checked={values.selectedStatusChangingEvents.includes(
                                event.name
                              )}
                              data-cy="status-changing-event"
                              onChange={(e) => {
                                if (e.target.checked)
                                  arrayHelpers.push(event.name);
                                else {
                                  const idx =
                                    values.selectedStatusChangingEvents.indexOf(
                                      event.name
                                    );
                                  arrayHelpers.remove(idx);
                                }
                              }}
                              slotProps={{
                                input: {
                                  'aria-label': 'primary checkbox',
                                },
                              }}
                            />
                          }
                          label={event.name}
                        />
                        <Box
                          component="p"
                          sx={{
                            margin: '-5px 0 0',
                            fontSize: 'small',
                            color: theme.palette.grey[400],
                          }}
                        >
                          {event.description}
                        </Box>
                      </Grid>
                    ))}
                  </>
                )}
              />
            )}
          </Grid>
          <Grid
            container
            spacing={1}
            sx={{
              justifyContent: 'flex-end',
              paddingTop: 1,
            }}
          >
            <Grid
              sx={{
                marginTop: 1,
              }}
            >
              <ErrorMessage name="selectedStatusChangingEvents" />
            </Grid>
            <Grid>
              <Button
                variant="outlined"
                color="error"
                disabled={isSubmitting || loadingEvents || isLoading}
                onClick={deleteClickHandler}
                sx={{ marginRight: 1 }}
              >
                Delete connection
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || loadingEvents || isLoading}
                data-cy="submit"
              >
                {isLoading && <UOLoader size={20} />}
                Set status changing events
              </Button>
            </Grid>
          </Grid>
        </Form>
      )}
    </Formik>
  );
};

export default SetStatusChangingEventsOnConnection;
