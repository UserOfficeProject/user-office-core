import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import Typography from '@mui/material/Typography';
import React, { useEffect, useState } from 'react';

import { UserRole, WorkflowStatus } from 'generated/sdk';

export type VisibilityRole = {
  id: number;
  title: string;
  shortCode: string;
};

type WorkflowStatusVisibilityDialogProps = {
  workflowStatus: WorkflowStatus | null;
  roles: VisibilityRole[];
  onClose: () => void;
  onSave: (workflowStatusId: number, roleIds: number[]) => void;
};

/**
 * Lets a user officer pick which roles can see proposals while they are in
 * a workflow status. No roles picked means every role can see them.
 */
const WorkflowStatusVisibilityDialog = ({
  workflowStatus,
  roles,
  onClose,
  onSave,
}: WorkflowStatusVisibilityDialogProps) => {
  const [selectedRoleIds, setSelectedRoleIds] = useState<number[]>([]);

  useEffect(() => {
    setSelectedRoleIds(workflowStatus?.visibleRoleIds ?? []);
  }, [workflowStatus]);

  // User officers always see every proposal, so they are not offered here.
  const selectableRoles = roles.filter(
    (role) => role.shortCode.toUpperCase() !== UserRole.USER_OFFICER
  );

  const toggleRole = (roleId: number) => {
    setSelectedRoleIds((current) =>
      current.includes(roleId)
        ? current.filter((id) => id !== roleId)
        : [...current, roleId]
    );
  };

  return (
    <Dialog
      open={!!workflowStatus}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      data-cy="workflow-status-visibility-modal"
    >
      <DialogTitle>
        Who can see proposals in &quot;{workflowStatus?.status.name}&quot;
      </DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="textSecondary" gutterBottom>
          Picked roles can see every proposal while it is in this status, even
          proposals they are not assigned to. Roles that are not picked cannot
          see them. The User role is the exception: applicants still only see
          their own proposals. User officers can always see every proposal.
        </Typography>
        {selectedRoleIds.length === 0 && (
          <Alert severity="info" sx={{ my: 1 }}>
            No roles picked: the normal access rules apply in this status.
          </Alert>
        )}
        <FormGroup>
          {selectableRoles.map((role) => (
            <FormControlLabel
              key={role.id}
              control={
                <Checkbox
                  checked={selectedRoleIds.includes(role.id)}
                  onChange={() => toggleRole(role.id)}
                  data-cy={`visible-role-${role.shortCode}-${role.id}`}
                />
              }
              label={role.title}
            />
          ))}
        </FormGroup>
      </DialogContent>
      <DialogActions>
        {selectedRoleIds.length > 0 && (
          <Button
            variant="text"
            onClick={() => setSelectedRoleIds([])}
            data-cy="clear-visible-roles"
          >
            Clear (visible to all)
          </Button>
        )}
        <Button variant="text" onClick={onClose}>
          Cancel
        </Button>
        <Button
          data-cy="save-visible-roles"
          onClick={() => {
            if (workflowStatus) {
              onSave(workflowStatus.workflowStatusId, selectedRoleIds);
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
