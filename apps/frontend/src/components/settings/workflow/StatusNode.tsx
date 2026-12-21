import DeleteIcon from '@mui/icons-material/Delete';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import { styled } from '@mui/material/styles';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import React, { useState } from 'react';
import { Handle, Position, ReactFlowState, useStore } from 'reactflow';

import { WorkflowStatus } from 'generated/sdk';
import withConfirm, { WithConfirmProps } from 'utils/withConfirm';
import { WORKFLOW_INITIAL_STATUSES } from 'utils/workflowInitialStatuses';

const Container = styled(Paper, {
  shouldForwardProp: (prop) => prop !== 'selected',
})<{ selected?: boolean }>(({ theme, selected }) => ({
  borderRadius: '12px',
  overflow: 'hidden',
  width: '300px',
  border: selected
    ? `2px solid ${theme.palette.primary.main}`
    : `1px solid ${theme.palette.divider}`,
  boxShadow: selected
    ? (theme.shadows[8] as string)
    : (theme.shadows[2] as string),
  transition: 'all 0.2s ease-in-out',
  '&:hover': {
    boxShadow: theme.shadows[4] as string,
  },
}));

const Title = styled('div')(({ theme }) => ({
  background: theme.palette.background.default,
  borderBottom: `1px solid ${theme.palette.divider}`,
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: '8px 12px',
  lineHeight: '1',
}));

const TitleContent = styled('div')({
  display: 'flex',
  alignItems: 'center',
  cursor: 'pointer',
  flex: 1,
});

const ExpandIcon = styled(ExpandMoreIcon, {
  shouldForwardProp: (prop) => prop !== 'expanded',
})<{ expanded: boolean }>(({ expanded }) => ({
  fontSize: '16px',
  marginRight: '4px',
  transform: expanded ? 'rotate(0deg)' : 'rotate(-90deg)', // Down when expanded, right when closed
}));

const Description = styled('div', {
  shouldForwardProp: (prop) => prop !== 'expanded',
})<{ expanded: boolean }>(({ expanded }) => ({
  alignItems: 'top',
  padding: expanded ? '10px' : '0 10px',
  lineHeight: '1',
  fontSize: '12px',
  maxHeight: expanded ? '200px' : '0',
  overflow: 'hidden',
  transition: 'max-height 0.3s ease-in-out, padding 0.3s ease-in-out',
  opacity: expanded ? 1 : 0,
}));

const StyledHandle = styled(Handle, {
  shouldForwardProp: (prop) => prop !== 'visible',
})<{ visible?: boolean }>(({ theme, visible = true }) => ({
  width: '8px',
  height: '8px',
  borderRadius: '50%',
  background: theme.palette.primary.light,
  border: `2px solid ${theme.palette.primary.main}`,
  opacity: visible ? 1 : 0,
  transition: 'opacity 0.2s',
  pointerEvents: visible ? 'auto' : 'none',
  zIndex: visible ? 10 : 0,
}));

const connectionNodeIdSelector = (state: ReactFlowState) =>
  state.connectionNodeId;

const FlexSpan = styled('span')({
  flex: 1,
  display: 'flex',
  justifyContent: 'space-between',
});

const HighlightCount = styled(Box)(({ theme }) => ({
  backgroundColor: theme.palette.secondary.main,
  color: theme.palette.secondary.contrastText,
  borderRadius: '12px',
  padding: '0 6px',
  minWidth: '20px',
  height: '20px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  marginLeft: '8px',
  fontSize: '12px',
  fontWeight: 'bold',
  lineHeight: 1,
}));

const DeleteButton = styled(IconButton)({
  position: 'absolute',
  right: '10px',
  background: '#EEE',
});

const WorkflowStatusId = styled(Typography)({
  padding: '0 10px 10px 10px',
});

const VisibilityRow = styled('div')(({ theme }) => ({
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  padding: '4px 12px',
  fontSize: '12px',
  color: theme.palette.text.secondary,
  cursor: 'pointer',
  '&:hover': {
    background: theme.palette.action.hover,
  },
}));

const TooltipList = styled('ul')({
  listStyle: 'none',
  padding: 0,
  margin: 0,
});

interface StatusNodeProps extends WithConfirmProps {
  id: string; // Node ID from React Flow
  data: {
    label: string;
    workflowStatus: WorkflowStatus;
    onDelete: (connectionId: string) => void;
    isReadOnly?: boolean;
    highlightCount?: number;
    entityIds?: string[];
    visibleRoleTitles?: string[];
    onEditVisibility?: () => void;
  };
  selected: boolean;
}

const StatusNode = ({ id, data, confirm, selected }: StatusNodeProps) => {
  const [expanded, setExpanded] = useState(false);
  const connectionNodeId = useStore(connectionNodeIdSelector);
  const isConnecting = !!connectionNodeId;

  const handleToggleExpand = (e: React.MouseEvent) => {
    if (!data.isReadOnly) {
      e.stopPropagation();
      setExpanded(!expanded);
    }
  };

  return (
    <div data-cy={`workflow_status_${data.workflowStatus.statusId}`}>
      <StyledHandle
        type="target"
        position={Position.Top}
        id="top-target"
        visible={isConnecting}
      />
      <StyledHandle
        type="target"
        position={Position.Right}
        id="right-target"
        style={{ top: '50%' }}
        visible={isConnecting}
      />
      <StyledHandle
        type="source"
        position={Position.Right}
        id="right-source"
        style={{ top: '50%' }}
        visible={!isConnecting}
      />
      <Container selected={selected && data.isReadOnly}>
        <Title>
          <TitleContent onClick={handleToggleExpand}>
            {!data.isReadOnly && <ExpandIcon expanded={expanded} />}
            <FlexSpan>
              <Typography
                variant="subtitle1"
                color="textPrimary"
                sx={{
                  fontWeight: 600,
                  fontSize: '14px',
                }}
              >
                {data.workflowStatus.status.name}
              </Typography>
              {data.isReadOnly &&
                !!data.highlightCount &&
                data.highlightCount > 0 && (
                  <Tooltip
                    title={
                      data.entityIds && data.entityIds.length > 0 ? (
                        <TooltipList>
                          {data.entityIds.map((id) => (
                            <li key={id}>
                              <Typography variant="caption">{id}</Typography>
                            </li>
                          ))}
                        </TooltipList>
                      ) : (
                        ''
                      )
                    }
                  >
                    <HighlightCount>{data.highlightCount}</HighlightCount>
                  </Tooltip>
                )}
            </FlexSpan>
          </TitleContent>
          {!data.isReadOnly &&
            WORKFLOW_INITIAL_STATUSES.includes(data.workflowStatus.statusId) ===
              false && (
              <DeleteButton
                size="small"
                onClick={(e) => {
                  e.stopPropagation();
                  confirm(
                    () => {
                      data.onDelete(id);
                    },
                    {
                      title: 'Delete status',
                      description: `Are you sure you want to delete the status?`,
                    }
                  )();
                }}
                title="Delete status"
              >
                <DeleteIcon
                  fontSize="small"
                  data-cy="remove-workflow-status-button"
                />
              </DeleteButton>
            )}
        </Title>
        {!data.isReadOnly && data.onEditVisibility && (
          <Tooltip title="Choose which roles can see proposals in this status, and what they answer">
            <VisibilityRow
              onClick={(e) => {
                e.stopPropagation();
                data.onEditVisibility?.();
              }}
              data-cy="edit-workflow-status-visibility"
            >
              <VisibilityOutlinedIcon sx={{ fontSize: '16px' }} />
              <span>
                {data.visibleRoleTitles && data.visibleRoleTitles.length > 0
                  ? `Visible to: ${data.visibleRoleTitles.join(', ')}`
                  : 'Visible to: default rules'}
              </span>
            </VisibilityRow>
          </Tooltip>
        )}
        {!data.isReadOnly && (
          <Description expanded={expanded}>
            {data.workflowStatus.status.id}{' '}
            {data.workflowStatus.status.description}
          </Description>
        )}
        {!data.isReadOnly && (
          <WorkflowStatusId
            variant="caption"
            color="textSecondary"
            hidden={!expanded}
          >
            Workflow Status ID: {data.workflowStatus.workflowStatusId}
          </WorkflowStatusId>
        )}

        <StyledHandle
          type="source"
          position={Position.Bottom}
          id="bottom-source"
          visible={!isConnecting}
        />
      </Container>
    </div>
  );
};

export default withConfirm(StatusNode);
