import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { Form, Formik } from 'formik';
import React, { useContext, useEffect, useState } from 'react';
import * as Yup from 'yup';

import { ActionButtonContainer } from 'components/common/ActionButtonContainer';
import ErrorMessage from 'components/common/ErrorMessage';
import FormikUIAutocomplete from 'components/common/FormikUIAutocomplete';
import UserManagementTable from 'components/common/UserManagementTable';
import { FeatureContext } from 'context/FeatureContextProvider';
import { SettingsContext } from 'context/SettingsContextProvider';
import { UserContext } from 'context/UserContextProvider';
import { BasicUserDetails, FeatureId, Invite, SettingsId } from 'generated/sdk';
import { useFormattedDateTime } from 'hooks/admin/useFormattedDateTime';
import { UserExperiment } from 'hooks/experiment/useUserExperiments';
import useDataApiWithFeedback from 'utils/useDataApiWithFeedback';
import { getFullUserName } from 'utils/user';
import withConfirm, { WithConfirmProps } from 'utils/withConfirm';

interface CreateUpdateVisitProps {
  event: UserExperiment;
  close: (updatedEvent: UserExperiment) => void;
}

function CreateUpdateVisit({
  event,
  close,
  confirm,
}: CreateUpdateVisitProps & WithConfirmProps) {
  const { user } = useContext(UserContext);
  const { api } = useDataApiWithFeedback();
  const [visitInvites, setVisitInvites] = useState<Invite[]>(
    event.visit?.registrationInvites || []
  );

  const { visit } = event;

  // editing an existing visit needs write rights; creating one needs create rights
  const readonly = visit
    ? !event.visitPerms.writeable
    : !event.visitPerms.createable;

  const featureContext = useContext(FeatureContext);
  const allowInviteByEmail = !!featureContext.featuresMap.get(
    FeatureId.EMAIL_INVITE
  )?.isEnabled;

  type ExtendedUserDetails = BasicUserDetails & {
    preVisitTrainingValidUntil: string | null;
  };

  const { toFormattedDateTime } = useFormattedDateTime({
    settingsFormatToUse: SettingsId.DATE_FORMAT,
  });

  const isPreVisitTrainingValid = (preVisitTrainingValidUntil: string | null) =>
    !!preVisitTrainingValidUntil &&
    new Date(preVisitTrainingValidUntil) > new Date();

  // Training is checked only when a training type is required for
  // visits (TRAINING_TYPE_FOR_VISIT is not empty).
  const { settingsMap } = useContext(SettingsContext);
  const trainingTypeForVisit =
    settingsMap
      .get(SettingsId.TRAINING_TYPE_FOR_VISIT)
      ?.settingsValue?.trim() || '';
  const isTrainingEnabled = !!trainingTypeForVisit;

  async function basicConvertToExtended(
    user: BasicUserDetails
  ): Promise<ExtendedUserDetails> {
    const response = await api().getTrainingValidUntil({
      userId: user.id,
      trainingType: trainingTypeForVisit,
    });

    return {
      preVisitTrainingValidUntil: response.getTrainingValidUntil ?? null,
      ...user,
    };
  }

  const [loadingSafety, setLoadingSafety] = useState(true);
  const [initialTeam, setInitialTeam] = useState<ExtendedUserDetails[]>(
    visit?.registrations.map((registration) => ({
      ...registration.user!,
      preVisitTrainingValidUntil: null,
    })) || []
  );

  useEffect(() => {
    const fetchSafety = async () => {
      if (isTrainingEnabled) {
        const team =
          visit?.registrations.map((registration) => registration.user!) || [];
        const extendedTeam = await Promise.all(
          team.map((user) => basicConvertToExtended(user))
        );
        setInitialTeam(extendedTeam);
        setLoadingSafety(false);
      } else {
        setLoadingSafety(false);
      }
    };
    fetchSafety();
  }, [isTrainingEnabled]);

  const initialValues = {
    team: initialTeam,
    teamLeadUserId: visit?.teamLead?.id || null,
    inviteEmails: visit?.registrationInvites || [],
  };

  if (loadingSafety) {
    return <p> loading</p>;
  }

  return (
    <Formik
      initialValues={initialValues}
      validationSchema={Yup.object().shape({
        team: Yup.array()
          .of(Yup.object())
          .required('Please add visitors')
          .min(1, 'Please add visitors'),
        teamLeadUserId: Yup.number()
          .typeError('Please select the team lead')
          .required('Please select the team lead')
          .test({
            message: 'Team lead must be one of the visitors',
            test: function (teamLeadUserId) {
              return this.parent.team
                .map((user: BasicUserDetails) => user.id)
                .includes(teamLeadUserId);
            },
          }),
        inviteEmails: Yup.array().default([]),
      })}
      onSubmit={async (values): Promise<void> => {
        if (visit) {
          const afterConfirm = () => {
            api({ toastSuccessMessage: 'Visit updated' })
              .updateVisit({
                visitId: visit.id,
                team: values.team.map((user) => user.id),
                teamLeadUserId: values.teamLeadUserId,
                inviteEmails: visitInvites.map((invite) => invite.email),
              })
              .then(({ updateVisit }) => {
                if (updateVisit) {
                  close({ ...event, visit: updateVisit });
                }
              });
          };

          const teamLeadChanged = () => {
            return (
              user.id === visit.teamLead?.id &&
              values.teamLeadUserId !== visit.teamLead?.id
            );
          };

          if (teamLeadChanged()) {
            confirm(
              async () => {
                afterConfirm();
              },
              {
                title: 'Please Confirm',
                description:
                  'Changing the Team Lead means you will no longer be the team lead. Only the PI and Team Lead can change the visitor list.',
              }
            )();
          } else {
            afterConfirm();
          }
        } else {
          api({ toastSuccessMessage: 'Visit created' })
            .createVisit({
              experimentPk: event.experimentPk,
              team: values.team?.map((user) => user.id),
              teamLeadUserId: values.teamLeadUserId as number,
            })
            .then(({ createVisit }) => {
              if (createVisit) {
                close({ ...event, visit: createVisit });
              }
            });
        }
      }}
    >
      {({ values, isSubmitting, setFieldValue }) => (
        <Form>
          <Typography variant="h6" sx={{ mb: 1 }}>
            {visit ? 'Update the visit' : 'Create new visit'}
          </Typography>
          {isTrainingEnabled && (
            <UserManagementTable<ExtendedUserDetails>
              title="Visitors"
              addModalTitle={readonly ? 'View Visitors' : 'Edit Visitors'}
              readonly={readonly}
              setInvites={setVisitInvites}
              invites={visitInvites}
              setUsers={(team: BasicUserDetails[]) => {
                setFieldValue('team', team);
              }}
              users={values.team || []}
              allowInviteByEmail={allowInviteByEmail}
              addButtonLabel="Add visitor"
              addButtonTooltip="Add a visitor"
              columnsToShow={[
                { title: 'Name', render: (user) => getFullUserName(user) },
                { title: 'Institution', field: 'institution' },
                {
                  title: 'Training Valid Until',
                  render: (user) =>
                    user.preVisitTrainingValidUntil
                      ? toFormattedDateTime(user.preVisitTrainingValidUntil)
                      : 'No valid training',
                },
              ]}
              compact
              convertUserToExtendedUser={basicConvertToExtended}
              mtOptions={{
                rowStyle: (rowData: ExtendedUserDetails) => ({
                  backgroundColor: isPreVisitTrainingValid(
                    rowData.preVisitTrainingValidUntil
                  )
                    ? '#54af23'
                    : '#b24343',
                }),
              }}
            />
          )}
          {!isTrainingEnabled && (
            <UserManagementTable<BasicUserDetails>
              title="Visitors"
              addModalTitle={readonly ? 'View Visitors' : 'Edit Visitors'}
              readonly={readonly}
              setInvites={setVisitInvites}
              invites={visitInvites}
              setUsers={(team: BasicUserDetails[]) => {
                setFieldValue('team', team);
              }}
              users={values.team || []}
              allowInviteByEmail={allowInviteByEmail}
              addButtonLabel="Add visitor"
              addButtonTooltip="Add a visitor"
              compact
              columnsToShow={[
                { title: 'Name', render: (user) => getFullUserName(user) },
                { title: 'Institution', field: 'institution' },
              ]}
            />
          )}
          <ErrorMessage name="team" />

          <Box sx={{ mt: 2 }}>
            <FormikUIAutocomplete
              items={values.team.map((user) => ({
                text: getFullUserName(user, true),
                value: user.id,
              }))}
              label="Team lead"
              name="teamLeadUserId"
              disabled={readonly}
              InputProps={{
                'data-cy': 'team-lead-user-dropdown',
                margin: 'dense',
              }}
            />
            <ErrorMessage name="teamLeadUserId" />
          </Box>

          <ActionButtonContainer sx={{ mt: 3 }}>
            <Button
              disabled={isSubmitting}
              variant="text"
              onClick={() => close(event)}
            >
              Close
            </Button>
            <Button
              disabled={isSubmitting || readonly}
              type="submit"
              data-cy="create-update-visit-button"
            >
              {visit ? 'Update' : 'Create'}
            </Button>
          </ActionButtonContainer>
        </Form>
      )}
    </Formik>
  );
}

export default withConfirm(CreateUpdateVisit);
