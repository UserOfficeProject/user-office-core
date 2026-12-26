import { MTableToolbar } from '@material-table/core';
import AddIcon from '@mui/icons-material/Add';
import Box from '@mui/material/Box';
import React, { ComponentProps, useLayoutEffect, useMemo, useRef } from 'react';

import ButtonWithDialog from 'hooks/common/ButtonWithDialog';

import AcceptInviteWithCode from './AcceptInviteWithCode';

type JoinWithInviteCodeButtonProps = {
  title: string;
  onAccepted?: () => void;
  'data-cy'?: string;
};

function JoinWithInviteCodeButton({
  title,
  onAccepted,
  ...rest
}: JoinWithInviteCodeButtonProps) {
  return (
    <ButtonWithDialog
      label={title}
      title={title}
      variant="outlined"
      startIcon={<AddIcon />}
      sx={{ whiteSpace: 'nowrap', flexShrink: 0 }}
      {...rest}
    >
      <AcceptInviteWithCode onAccepted={onAccepted} />
    </ButtonWithDialog>
  );
}

export function useJoinWithInviteCodeToolbar({
  enabled,
  title,
  dataCy,
  onAccepted,
}: {
  enabled: boolean;
  title: string;
  dataCy: string;
  onAccepted: () => void;
}) {
  const onAcceptedRef = useRef(onAccepted);
  useLayoutEffect(() => {
    onAcceptedRef.current = onAccepted;
  });

  return useMemo(() => {
    if (!enabled) {
      return undefined;
    }

    const ToolbarWithJoinButton = (
      toolbarProps: ComponentProps<typeof MTableToolbar>
    ) => (
      <Box sx={{ display: 'flex', alignItems: 'center' }}>
        <Box sx={{ flex: 1, minWidth: 0, '& .MuiToolbar-root': { px: 0 } }}>
          <MTableToolbar {...toolbarProps} />
        </Box>
        <JoinWithInviteCodeButton
          title={title}
          data-cy={dataCy}
          onAccepted={() => onAcceptedRef.current()}
        />
      </Box>
    );

    return ToolbarWithJoinButton;
  }, [enabled, title, dataCy]);
}
