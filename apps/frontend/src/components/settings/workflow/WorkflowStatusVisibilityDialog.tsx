import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { useEffect, useState } from 'react';

import {
  TemplateGroupId,
  UserRole,
  WorkflowStatus,
  WorkflowStatusVisibleRoleInput,
} from 'generated/sdk';
import { useTemplates } from 'hooks/template/useTemplates';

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

const NO_TEMPLATE = '';
const MAX_NAME_LENGTH = 100;

/**
 * Lets a user officer pick which roles can see proposals while they are in
 * a workflow status, and optionally a status questionnaire each picked role
 * answers for the proposal. No roles picked means the normal rules apply.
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
      ) ??
        workflowStatus?.visibleRoleIds?.map((roleId) => ({ roleId })) ??
        []
    );
  }, [workflowStatus]);

  const selectedRoleIds = selectedRoles.map((role) => role.roleId);

  // User officers always see every proposal, so they are not offered here.
  const selectableRoles = roles.filter(
    (role) => role.shortCode.toUpperCase() !== UserRole.USER_OFFICER
  );

  // Applicants never read other roles' answers
  const selectableReaderRoles = selectableRoles.filter(
    (role) => role.shortCode.toUpperCase() !== UserRole.USER
  );

  const toggleRole = (roleId: number) => {
    setSelectedRoles((current) =>
      current.some((role) => role.roleId === roleId)
        ? current.filter((role) => role.roleId !== roleId)
        : [...current, { roleId, templateId: null, answerReaderRoleIds: [] }]
    );
  };

  const setRoleAnswerReaders = (roleId: number, readerRoleIds: number[]) => {
    setSelectedRoles((current) =>
      current.map((role) =>
        role.roleId === roleId
          ? { ...role, answerReaderRoleIds: readerRoleIds }
          : role
      )
    );
  };

  const roleTitle = (roleId: number) =>
    roles.find((role) => role.id === roleId)?.title ?? `Role ${roleId}`;

  const setRoleTemplate = (roleId: number, templateId: number | null) => {
    setSelectedRoles((current) =>
      current.map((role) =>
        role.roleId === roleId ? { ...role, templateId } : role
      )
    );
  };

  const setRoleQuestionnaireName = (
    roleId: number,
    questionnaireName: string
  ) => {
    setSelectedRoles((current) =>
      current.map((role) =>
        role.roleId === roleId ? { ...role, questionnaireName } : role
      )
    );
  };

  // Keep a template that has since been archived selectable, so saving the
  // dialog does not silently drop it
  const templateOptions = [...(templates ?? [])];
  selectedRoles.forEach(({ templateId }) => {
    if (
      templateId &&
      !templateOptions.some((template) => template.templateId === templateId)
    ) {
      templateOptions.push({
        templateId,
        name: `Template ${templateId} (archived)`,
      } as (typeof templateOptions)[number]);
    }
  });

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
        <Typography variant="body2" color="textSecondary" gutterBottom>
          You can also give a picked role a questionnaire to answer for the
          proposal while it is in this status. Everyone with that role shares
          one answer per proposal. Questionnaires are made under Templates,
          Status questionnaires. Name the review, for example &quot;Bio
          review&quot;, so people can tell the reviews apart.
        </Typography>
        <Typography variant="body2" color="textSecondary" gutterBottom>
          User officers can read every answer. Pick other roles under
          &quot;Answers readable by&quot; to let them read a role&apos;s answers
          once they are submitted; they also need to be able to see the
          proposal.
        </Typography>
        {selectedRoleIds.length === 0 && (
          <Alert severity="info" sx={{ my: 1 }}>
            No roles picked: the normal access rules apply in this status.
          </Alert>
        )}
        <FormGroup>
          {selectableRoles.map((role) => {
            const selected = selectedRoles.find(
              (selectedRole) => selectedRole.roleId === role.id
            );

            return (
              <Stack key={role.id} sx={{ pb: selected?.templateId ? 1 : 0 }}>
                <Stack
                  direction="row"
                  spacing={2}
                  sx={{
                    minHeight: 56,
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={!!selected}
                        onChange={() => toggleRole(role.id)}
                        data-cy={`visible-role-${role.shortCode}-${role.id}`}
                      />
                    }
                    label={role.title}
                  />
                  {selected && (
                    <TextField
                      select
                      size="small"
                      label="Questionnaire"
                      sx={{ minWidth: 240 }}
                      slotProps={{
                        select: { displayEmpty: true },
                        inputLabel: { shrink: true },
                      }}
                      value={selected.templateId ?? NO_TEMPLATE}
                      onChange={(event) =>
                        setRoleTemplate(
                          role.id,
                          event.target.value === NO_TEMPLATE
                            ? null
                            : Number(event.target.value)
                        )
                      }
                      data-cy={`status-questionnaire-${role.shortCode}-${role.id}`}
                    >
                      <MenuItem value={NO_TEMPLATE}>
                        <em>None</em>
                      </MenuItem>
                      {templateOptions.map((template) => (
                        <MenuItem
                          key={template.templateId}
                          value={template.templateId}
                        >
                          {template.name}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}
                </Stack>
                {selected?.templateId && (
                  <TextField
                    size="small"
                    label="Review name"
                    placeholder={`${role.title} · ${workflowStatus?.status.name}`}
                    sx={{ ml: 4, mb: 2 }}
                    slotProps={{
                      htmlInput: { maxLength: MAX_NAME_LENGTH },
                      inputLabel: { shrink: true },
                    }}
                    value={selected.questionnaireName ?? ''}
                    onChange={(event) =>
                      setRoleQuestionnaireName(role.id, event.target.value)
                    }
                    data-cy={`status-questionnaire-name-${role.shortCode}-${role.id}`}
                  />
                )}
                {selected?.templateId && (
                  <TextField
                    select
                    size="small"
                    label="Answers readable by"
                    sx={{ ml: 4 }}
                    slotProps={{
                      select: {
                        multiple: true,
                        displayEmpty: true,
                        renderValue: (value) => {
                          const readerRoleIds = value as number[];

                          return readerRoleIds.length === 0 ? (
                            <em>User officers only</em>
                          ) : (
                            readerRoleIds.map(roleTitle).join(', ')
                          );
                        },
                      },
                      inputLabel: { shrink: true },
                    }}
                    value={(selected.answerReaderRoleIds ?? []).filter((id) =>
                      selectableReaderRoles.some((role) => role.id === id)
                    )}
                    onChange={(event) => {
                      const value = event.target.value as unknown as
                        | number[]
                        | string;
                      setRoleAnswerReaders(
                        role.id,
                        typeof value === 'string'
                          ? value.split(',').map(Number)
                          : value
                      );
                    }}
                    data-cy={`status-questionnaire-readers-${role.shortCode}-${role.id}`}
                  >
                    {selectableReaderRoles
                      .filter((readerRole) => readerRole.id !== role.id)
                      .map((readerRole) => (
                        <MenuItem key={readerRole.id} value={readerRole.id}>
                          <Checkbox
                            size="small"
                            checked={
                              selected.answerReaderRoleIds?.includes(
                                readerRole.id
                              ) ?? false
                            }
                          />
                          {readerRole.title}
                        </MenuItem>
                      ))}
                  </TextField>
                )}
              </Stack>
            );
          })}
        </FormGroup>
      </DialogContent>
      <DialogActions>
        {selectedRoleIds.length > 0 && (
          <Button
            variant="text"
            onClick={() => setSelectedRoles([])}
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
