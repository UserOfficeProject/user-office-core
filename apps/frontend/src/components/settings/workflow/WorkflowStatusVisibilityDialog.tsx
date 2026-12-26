import AddIcon from '@mui/icons-material/Add';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { useEffect, useState } from 'react';

import {
  TemplateGroupId,
  UserRole,
  WorkflowStatus,
  WorkflowStatusVisibleRoleInput,
} from 'generated/sdk';
import { useTemplates } from 'hooks/template/useTemplates';

import WorkflowStatusRoleCard from './WorkflowStatusRoleCard';

export type VisibilityRole = {
  id: number;
  title: string;
  shortCode: string;
};

type WorkflowStatusVisibilityDialogProps = {
  workflowStatus: WorkflowStatus | null;
  roles: VisibilityRole[];
  onClose: () => void;
  onSave: (
    workflowStatusId: number,
    roles: WorkflowStatusVisibleRoleInput[]
  ) => void;
};

const isRole = (role: VisibilityRole, userRole: UserRole) =>
  role.shortCode.toUpperCase() === userRole;

/**
 * Lets a user officer pick which roles can see proposals while they are in
 * a workflow status, and optionally the review each picked role does for the
 * proposal. No roles picked means the normal rules apply.
 */
const WorkflowStatusVisibilityDialog = ({
  workflowStatus,
  roles,
  onClose,
  onSave,
}: WorkflowStatusVisibilityDialogProps) => {
  const [selectedRoles, setSelectedRoles] = useState<
    WorkflowStatusVisibleRoleInput[]
  >([]);
  const [addRoleAnchor, setAddRoleAnchor] = useState<HTMLElement | null>(null);
  const { templates } = useTemplates({
    group: TemplateGroupId.STATUS_QUESTIONNAIRE,
    isArchived: false,
  });

  useEffect(() => {
    setSelectedRoles(
      workflowStatus?.visibleRoles?.map(
        ({ roleId, templateId, answerReaderRoleIds, questionnaireName }) => ({
          roleId,
          templateId,
          answerReaderRoleIds,
          questionnaireName,
        })
      ) ?? []
    );
  }, [workflowStatus]);

  // User officers always see every proposal, so they are not offered here
  const selectableRoles = roles.filter(
    (role) => !isRole(role, UserRole.USER_OFFICER)
  );
  const rolesToAdd = selectableRoles.filter(
    (role) => !selectedRoles.some(({ roleId }) => roleId === role.id)
  );
  // Applicants never read other roles' answers
  const readerRoles = selectableRoles.filter(
    (role) => !isRole(role, UserRole.USER)
  );

  const addRole = (roleId: number) => {
    setSelectedRoles((current) => [
      ...current,
      { roleId, templateId: null, answerReaderRoleIds: [] },
    ]);
    setAddRoleAnchor(null);
  };

  const removeRole = (roleId: number) =>
    setSelectedRoles((current) =>
      current.filter((role) => role.roleId !== roleId)
    );

  const updateRole = (updatedRole: WorkflowStatusVisibleRoleInput) =>
    setSelectedRoles((current) =>
      current.map((role) =>
        role.roleId === updatedRole.roleId ? updatedRole : role
      )
    );

  return (
    <Dialog
      open={!!workflowStatus}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      data-cy="workflow-status-visibility-modal"
    >
      <DialogTitle>
        Who can see and review proposals in &quot;{workflowStatus?.status.name}
        &quot;
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          {selectedRoles.length === 0 ? (
            <Alert severity="info">
              No roles added: the normal access rules apply in this status.
            </Alert>
          ) : (
            <Typography variant="body2" color="textSecondary">
              Only these roles see proposals in this status. User officers
              always see everything.
            </Typography>
          )}
          {selectedRoles.map((selectedRole) => {
            const role = roles.find(({ id }) => id === selectedRole.roleId);

            return (
              <WorkflowStatusRoleCard
                key={selectedRole.roleId}
                role={selectedRole}
                title={role?.title ?? `Role ${selectedRole.roleId}`}
                onlySeesOwnProposals={!!role && isRole(role, UserRole.USER)}
                statusName={workflowStatus?.status.name ?? ''}
                templates={templates ?? []}
                readerRoles={readerRoles.filter(
                  ({ id }) => id !== selectedRole.roleId
                )}
                onChange={updateRole}
                onRemove={() => removeRole(selectedRole.roleId)}
              />
            );
          })}
          <Button
            variant="outlined"
            startIcon={<AddIcon />}
            sx={{ alignSelf: 'flex-start' }}
            disabled={rolesToAdd.length === 0}
            onClick={(event) => setAddRoleAnchor(event.currentTarget)}
            data-cy="add-visible-role"
          >
            Add role
          </Button>
        </Stack>
        <Menu
          anchorEl={addRoleAnchor}
          open={!!addRoleAnchor}
          onClose={() => setAddRoleAnchor(null)}
        >
          {rolesToAdd.map((role) => (
            <MenuItem
              key={role.id}
              onClick={() => addRole(role.id)}
              data-cy={`add-visible-role-${role.shortCode}-${role.id}`}
            >
              {role.title}
            </MenuItem>
          ))}
        </Menu>
      </DialogContent>
      <DialogActions>
        <Button variant="text" onClick={onClose}>
          Cancel
        </Button>
        <Button
          data-cy="save-visible-roles"
          onClick={() => {
            if (workflowStatus) {
              onSave(workflowStatus.workflowStatusId, selectedRoles);
            }
            onClose();
          }}
        >
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default WorkflowStatusVisibilityDialog;
