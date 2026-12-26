import DeleteIcon from '@mui/icons-material/Delete';
import Checkbox from '@mui/material/Checkbox';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import React from 'react';

import { WorkflowStatusVisibleRoleInput } from 'generated/sdk';

const NO_TEMPLATE = '';
const MAX_NAME_LENGTH = 100;

type WorkflowStatusRoleCardProps = {
  role: WorkflowStatusVisibleRoleInput;
  title: string;
  onlySeesOwnProposals: boolean;
  statusName: string;
  templates: { templateId: number; name: string }[];
  readerRoles: { id: number; title: string }[];
  onChange: (role: WorkflowStatusVisibleRoleInput) => void;
  onRemove: () => void;
};

/**
 * One role picked on a workflow status, and the review it does there.
 */
const WorkflowStatusRoleCard = ({
  role,
  title,
  onlySeesOwnProposals,
  statusName,
  templates,
  readerRoles,
  onChange,
  onRemove,
}: WorkflowStatusRoleCardProps) => {
  // Keep a template that has since been archived selectable, so saving the
  // dialog does not silently drop it
  const templateOptions =
    role.templateId &&
    !templates.some(({ templateId }) => templateId === role.templateId)
      ? [
          ...templates,
          {
            templateId: role.templateId,
            name: `Template ${role.templateId} (archived)`,
          },
        ]
      : templates;

  return (
    <Paper
      variant="outlined"
      sx={{ p: 2 }}
      data-cy={`visible-role-${role.roleId}`}
    >
      <Stack spacing={2}>
        <Stack
          direction="row"
          sx={{ alignItems: 'center', justifyContent: 'space-between' }}
        >
          <div>
            <Typography variant="subtitle1">{title}</Typography>
            {onlySeesOwnProposals && (
              <Typography variant="body2" color="textSecondary">
                Only sees its own proposals.
              </Typography>
            )}
          </div>
          <Tooltip title="Remove role">
            <IconButton
              size="small"
              aria-label={`Remove ${title}`}
              onClick={onRemove}
              data-cy="remove-visible-role"
            >
              <DeleteIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>
        <TextField
          select
          fullWidth
          size="small"
          label="Questionnaire"
          slotProps={{
            select: { displayEmpty: true },
            inputLabel: { shrink: true },
          }}
          value={role.templateId ?? NO_TEMPLATE}
          onChange={(event) =>
            onChange({
              ...role,
              templateId:
                event.target.value === NO_TEMPLATE
                  ? null
                  : Number(event.target.value),
            })
          }
          helperText={
            role.templateId
              ? 'Everyone with the role shares one answer per proposal.'
              : undefined
          }
          data-cy="status-questionnaire-template"
        >
          <MenuItem value={NO_TEMPLATE}>
            <em>None, can only see proposals</em>
          </MenuItem>
          {templateOptions.map((template) => (
            <MenuItem key={template.templateId} value={template.templateId}>
              {template.name}
            </MenuItem>
          ))}
        </TextField>
        {!!role.templateId && (
          <>
            <TextField
              fullWidth
              size="small"
              label="Review name"
              placeholder={`${title} · ${statusName}`}
              slotProps={{
                htmlInput: { maxLength: MAX_NAME_LENGTH },
                inputLabel: { shrink: true },
              }}
              value={role.questionnaireName ?? ''}
              onChange={(event) =>
                onChange({ ...role, questionnaireName: event.target.value })
              }
              data-cy="status-questionnaire-name"
            />
            <TextField
              select
              fullWidth
              size="small"
              label="Answers readable by"
              slotProps={{
                select: {
                  multiple: true,
                  displayEmpty: true,
                  renderValue: (value) => {
                    const titles = readerRoles
                      .filter(({ id }) => (value as number[]).includes(id))
                      .map((readerRole) => readerRole.title);

                    return titles.length === 0 ? (
                      <em>User officers only</em>
                    ) : (
                      `User officers, ${titles.join(', ')}`
                    );
                  },
                },
                inputLabel: { shrink: true },
              }}
              value={(role.answerReaderRoleIds ?? []).filter((readerRoleId) =>
                readerRoles.some(({ id }) => id === readerRoleId)
              )}
              onChange={(event) =>
                onChange({
                  ...role,
                  answerReaderRoleIds: event.target
                    .value as unknown as number[],
                })
              }
              data-cy="status-questionnaire-readers"
            >
              {readerRoles.map((readerRole) => (
                <MenuItem key={readerRole.id} value={readerRole.id}>
                  <Checkbox
                    size="small"
                    checked={
                      role.answerReaderRoleIds?.includes(readerRole.id) ?? false
                    }
                  />
                  {readerRole.title}
                </MenuItem>
              ))}
            </TextField>
          </>
        )}
      </Stack>
    </Paper>
  );
};

export default WorkflowStatusRoleCard;
