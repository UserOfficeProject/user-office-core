import Clear from '@mui/icons-material/Clear';
import Person from '@mui/icons-material/Person';
import PersonAdd from '@mui/icons-material/PersonAdd';
import Button from '@mui/material/Button';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import React, { useState, useContext } from 'react';
import { useTranslation } from 'react-i18next';

import { ActionButtonContainer } from 'components/common/ActionButtonContainer';
import MaterialTable from 'components/common/MaterialTable';
import UOLoader from 'components/common/UOLoader';
import ProposalPeopleSelectorModal, {
  AddParticipantsData,
} from 'components/proposal/ProposalPeopleSelectorModal';
import { UserContext } from 'context/UserContextProvider';
import { BasicUserDetails, UserRole, Fap } from 'generated/sdk';
import { useCheckAccess } from 'hooks/common/useCheckAccess';
import { useRenewToken } from 'hooks/common/useRenewToken';
import { FapMember, useFapReviewersData } from 'hooks/fap/useFapReviewersData';
import { tableIcons } from 'utils/materialIcons';
import useDataApiWithFeedback from 'utils/useDataApiWithFeedback';
import { getFullUserName, getPreferredName } from 'utils/user';
import withConfirm, { WithConfirmType } from 'utils/withConfirm';

type BasicUserDetailsWithRole = BasicUserDetails & { roleId: UserRole };

type OpenModal = 'reviewer' | 'chair' | 'secretary';

type FapMembersProps = {
  data: Fap;
  onFapUpdate: (fap: Fap) => void;
  confirm: WithConfirmType;
};

const columns = [
  {
    title: 'Name',
    render: (rowData: FapMember) => getPreferredName(rowData.user),
  },
  {
    title: 'Surname',
    field: 'user.lastname',
  },
  {
    title: 'Institution',
    field: 'user.institution',
  },
  {
    title: '# Proposals Currently Assigned',
    field: 'proposalsCountByCall',
  },
];

const FapMembers = ({
  data: fapData,
  onFapUpdate,
  confirm,
}: FapMembersProps) => {
  const [modalOpen, setModalOpen] = useState<OpenModal | null>(null);
  const closeModal = () => setModalOpen(null);
  const { user } = useContext(UserContext);
  const { setRenewTokenValue } = useRenewToken();
  const { loadingMembers, FapReviewersData, setFapReviewersData } =
    useFapReviewersData(fapData.id, modalOpen !== null);
  const { api } = useDataApiWithFeedback();
  const hasAccessRights = useCheckAccess([
    UserRole.USER_OFFICER,
    UserRole.FAP_CHAIR,
    UserRole.FAP_SECRETARY,
  ]);
  const isUserOfficer = useCheckAccess([UserRole.USER_OFFICER]);
  const { t } = useTranslation();

  const assignChairOrSecretary =
    (roleId: UserRole.FAP_CHAIR | UserRole.FAP_SECRETARY) =>
    async ({ users }: AddParticipantsData): Promise<void> => {
      const [selectedUser] = users;
      const isChair = roleId === UserRole.FAP_CHAIR;

      await api({
        toastSuccessMessage: `${t('FAP')} ${
          isChair ? 'chair' : 'secretary'
        } assigned successfully!`,
      }).assignChairOrSecretary({
        assignChairOrSecretaryToFapInput: {
          fapId: fapData.id,
          roleId,
          userId: selectedUser.id,
        },
      });

      closeModal();

      const currentMembers = isChair
        ? fapData.fapChairs
        : fapData.fapSecretaries;

      if (isChair) {
        onFapUpdate({
          ...fapData,
          fapChairs:
            fapData.fapChairs?.concat([selectedUser]) ?? fapData.fapChairs,
          fapChairsCurrentProposalCounts:
            fapData.fapChairsCurrentProposalCounts.concat([
              { userId: selectedUser.id, count: 0 },
            ]),
        });
      } else {
        onFapUpdate({
          ...fapData,
          fapSecretaries:
            fapData.fapSecretaries?.concat([selectedUser]) ??
            fapData.fapSecretaries,
          fapSecretariesCurrentProposalCounts:
            fapData.fapSecretariesCurrentProposalCounts.concat([
              { userId: selectedUser.id, count: 0 },
            ]),
        });
      }

      if (
        selectedUser.id === user.id ||
        currentMembers?.find((member) => member.id === user.id)
      ) {
        setRenewTokenValue();
      }
    };

  const addMember = async ({ users }: AddParticipantsData): Promise<void> => {
    await api({
      toastSuccessMessage: `${t('FAP')} member assigned successfully!`,
    }).assignReviewersToFap({
      memberIds: users.map((user) => user.id),
      fapId: fapData.id,
    });

    closeModal();

    setFapReviewersData((fapReviewers) => [
      ...fapReviewers,
      ...users.map((user) => ({ userId: user.id, fapId: fapData.id, user })),
    ]);
  };

  const removeMember = async (
    user: BasicUserDetailsWithRole
  ): Promise<void> => {
    await api({
      toastSuccessMessage: `${t('FAP')} member removed successfully!`,
    }).removeMemberFromFap({
      memberId: user.id,
      fapId: fapData.id,
      roleId: user.roleId,
    });

    switch (user.roleId) {
      case UserRole.FAP_REVIEWER:
        setFapReviewersData((fapReviewers) =>
          fapReviewers.filter(({ userId }) => userId !== user.id)
        );
        break;
      case UserRole.FAP_SECRETARY:
        onFapUpdate({
          ...fapData,
          fapSecretaries: fapData.fapSecretaries.filter(
            (sec) => sec.id !== user.id
          ),
        });
        break;
      case UserRole.FAP_CHAIR:
        onFapUpdate({
          ...fapData,
          fapChairs: fapData.fapChairs.filter((chair) => chair.id !== user.id),
        });
    }
  };

  const removeChairOrSecretary = (
    memberToRemove: BasicUserDetails,
    roleId: UserRole
  ) => {
    confirm(
      () => {
        removeMember({
          ...memberToRemove,
          roleId: roleId,
        });
      },
      {
        title: `Remove ${t('fap')} member`,
        description: `Are you sure you want to remove ${getFullUserName(
          memberToRemove
        )} from this ${t('fap')}?`,
      }
    )();
  };

  if (loadingMembers) {
    return <UOLoader style={{ marginLeft: '50%', marginTop: '20px' }} />;
  }

  const AddPersonIcon = () => <PersonAdd data-cy="add-member" />;

  const alreadySelectedMembers = FapReviewersData.map(({ userId }) => userId)
    .concat(fapData.fapSecretaries.map((sec) => sec.id))
    .concat(fapData.fapChairs.map((chair) => chair.id));

  const FapReviewersDataWithId = FapReviewersData.map((fapReviewer) =>
    Object.assign(fapReviewer, { id: fapReviewer.userId })
  );

  const fapChairSecTable = (data: BasicUserDetails[], isChair: boolean) => {
    const chairOrSec = isChair ? 'Chair' : 'Secretary';

    return (
      <TableContainer component={Paper}>
        <Table aria-label="simple table">
          <TableHead>
            <TableRow>
              <TableCell>{isChair ? 'Chairs' : 'Secretaries'}</TableCell>
              <TableCell align="left"># Proposals Currently Assigned</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {data.map((user, index) => (
              <TableRow
                key={user.lastname}
                sx={{ '&:last-child td, &:last-child th': { border: 0 } }}
              >
                <TableCell align="left">
                  <TextField
                    key={user.id}
                    name={`${t('FAP')}${chairOrSec}`}
                    id={`Fap${chairOrSec}-` + user.id}
                    label={`${t('FAP')} ${chairOrSec}`}
                    type="text"
                    value={getFullUserName(user)}
                    margin="normal"
                    fullWidth
                    data-cy={`${t('FAP')}${chairOrSec}`}
                    required
                    InputProps={{
                      readOnly: true,
                      endAdornment: isUserOfficer && (
                        <>
                          <Tooltip title={`Remove ${t('FAP')} ${chairOrSec}`}>
                            <IconButton
                              aria-label={`Remove ${t('FAP')} ${chairOrSec}`}
                              onClick={() =>
                                removeChairOrSecretary(
                                  user,
                                  isChair
                                    ? UserRole.FAP_CHAIR
                                    : UserRole.FAP_SECRETARY
                                )
                              }
                            >
                              <Clear />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title={`Set ${t('FAP')} ${chairOrSec}`}>
                            <IconButton
                              edge="start"
                              onClick={() =>
                                setModalOpen(isChair ? 'chair' : 'secretary')
                              }
                            >
                              <Person />
                            </IconButton>
                          </Tooltip>
                        </>
                      ),
                    }}
                  />
                </TableCell>
                <TableCell align="left" data-cy={`proposal-count-${user.id}`}>
                  {isChair
                    ? fapData.fapChairsCurrentProposalCounts[index].count || 0
                    : fapData.fapSecretariesCurrentProposalCounts[index]
                        .count || 0}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    );
  };

  return (
    <>
      <ProposalPeopleSelectorModal
        modalOpen={modalOpen === 'reviewer'}
        onClose={closeModal}
        onAddParticipants={addMember}
        excludeUserIds={alreadySelectedMembers}
        title="Add Reviewers"
        filterRole={UserRole.FAP_REVIEWER}
        multiple
      />
      <ProposalPeopleSelectorModal
        modalOpen={modalOpen === 'chair'}
        onClose={closeModal}
        onAddParticipants={assignChairOrSecretary(UserRole.FAP_CHAIR)}
        excludeUserIds={alreadySelectedMembers}
        title={`Set ${t('FAP')} Chair`}
        filterRole={UserRole.FAP_REVIEWER}
        multiple={false}
      />
      <ProposalPeopleSelectorModal
        modalOpen={modalOpen === 'secretary'}
        onClose={closeModal}
        onAddParticipants={assignChairOrSecretary(UserRole.FAP_SECRETARY)}
        excludeUserIds={alreadySelectedMembers}
        title={`Set ${t('FAP')} Secretary`}
        filterRole={UserRole.FAP_REVIEWER}
        multiple={false}
      />
      <Typography variant="h6" component="h2" gutterBottom>
        {`${fapData.code} - ${t('FAP')} Members`}
      </Typography>
      <Grid container spacing={3} alignItems="center">
        <Grid item sm={6} xs={12}>
          {fapChairSecTable(fapData.fapChairs, true)}
        </Grid>
        <Grid item sm={6} xs={12}>
          {fapChairSecTable(fapData.fapSecretaries, false)}
        </Grid>
      </Grid>
      {isUserOfficer && (
        <Stack
          direction="row"
          display="flex"
          justifyContent="space-between"
          marginTop={'10px'}
          marginBottom={'10px'}
        >
          <Button
            onClick={() => setModalOpen('chair')}
            aria-label={`Add New ${t('FAP')} Chair Button`}
            data-cy="add-chair-button"
          >
            Add Chair
          </Button>
          <Button
            onClick={() => setModalOpen('secretary')}
            aria-label={`Add New ${t('FAP')} Secretary Button`}
            data-cy="add-secretary-button"
          >
            Add Secretary
          </Button>
        </Stack>
      )}
      <Grid container spacing={3}>
        <Grid data-cy="fap-reviewers-table" item xs={12}>
          <MaterialTable
            icons={tableIcons}
            title={
              <Typography variant="h6" component="h3">
                Reviewers
              </Typography>
            }
            columns={columns}
            data={FapReviewersDataWithId}
            editable={
              hasAccessRights
                ? {
                    deleteTooltip: () => 'Remove reviewer',
                    onRowDelete: ({
                      user,
                    }: {
                      user: BasicUserDetails;
                    }): Promise<void> =>
                      removeMember({
                        ...user,
                        roleId: UserRole.FAP_REVIEWER,
                      }),
                  }
                : {}
            }
            options={{
              search: false,
            }}
          />
          {hasAccessRights && (
            <ActionButtonContainer>
              <Button
                variant="outlined"
                onClick={() => setModalOpen('reviewer')}
                data-cy="add-participant-button"
                startIcon={<AddPersonIcon />}
              >
                Add reviewers
              </Button>
            </ActionButtonContainer>
          )}
        </Grid>
      </Grid>
    </>
  );
};

export default withConfirm(FapMembers);
