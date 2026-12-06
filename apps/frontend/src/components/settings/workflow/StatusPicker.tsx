import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { useState } from 'react';

import { Status } from 'generated/sdk';
import { WORKFLOW_INITIAL_STATUSES } from 'utils/workflowInitialStatuses';

interface StatusPickerProps {
  statuses: Status[];
  onDragStart: (status: Status) => void;
}

const StatusPicker = ({ statuses, onDragStart }: StatusPickerProps) => {
  const [searchTerm, setSearchTerm] = useState('');

  // Filter statuses based on search term
  const filteredStatuses = statuses
    .filter(
      (status) =>
        status.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (status.description &&
          status.description.toLowerCase().includes(searchTerm.toLowerCase()))
    )
    .filter(
      (status) => WORKFLOW_INITIAL_STATUSES.includes(status.id) === false
    );

  return (
    <Paper style={{ height: '100%', overflow: 'auto', padding: '10px' }}>
      <Typography variant="h6" component="h2" gutterBottom>
        Available Statuses
      </Typography>
      <Typography
        variant="body2"
        color="textSecondary"
        sx={{
          marginBottom: '16px',
        }}
      >
        Drag a status into the diagram to add it to the workflow.
      </Typography>
      <TextField
        fullWidth
        size="small"
        placeholder="Search statuses..."
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
        style={{ marginBottom: '10px' }}
        variant="outlined"
      />
      <List dense style={{ maxHeight: '400px', overflow: 'auto' }}>
        {filteredStatuses.map((status) => (
          <ListItemButton
            key={status.id}
            draggable
            onDragStart={(event) => {
              event.dataTransfer.setData(
                'application/reactflow',
                status.id.toString()
              );
              event.dataTransfer.effectAllowed = 'move';
              onDragStart(status);
            }}
            data-cy={`status_${status.id}`}
            style={{
              marginBottom: '5px',
              border: '1px solid #e0e0e0',
              borderRadius: '4px',
              backgroundColor: '#f5f5f5',
            }}
          >
            <ListItemText
              primary={status.name}
              secondary={status.description}
              slotProps={{
                primary: { variant: 'subtitle2' },
                secondary: { variant: 'caption' },
              }}
            />
          </ListItemButton>
        ))}
        {filteredStatuses.length === 0 && searchTerm && (
          <Typography color="textSecondary">
            No statuses match your search
          </Typography>
        )}
      </List>
    </Paper>
  );
};

export default StatusPicker;
