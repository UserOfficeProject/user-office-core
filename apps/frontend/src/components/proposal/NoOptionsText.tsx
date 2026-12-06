import ListItemButton from '@mui/material/ListItemButton';
import Typography from '@mui/material/Typography';
import React from 'react';

import { BasicUserDetails } from 'generated/sdk';
import { isValidEmail } from 'utils/net';
import { getFullUserNameWithInstitution } from 'utils/user';

interface NoOptionsTextProps {
  query: string;
  onAddEmail: (email: string) => void;
  onAddUser: (user: BasicUserDetails) => void;
  exactEmailMatch?: BasicUserDetails;
  excludeEmails?: string[];
  minSearchLength?: number;
  /* If true, require full email addresses outside previous collaborators. */
  isEmailSearchOnly: boolean;
  allowInviteByEmail?: boolean;
}

function NoOptionsText({
  query,
  onAddEmail,
  onAddUser,
  exactEmailMatch,
  excludeEmails = [],
  minSearchLength = 3,
  isEmailSearchOnly,
  allowInviteByEmail = false,
}: NoOptionsTextProps) {
  if (exactEmailMatch) {
    return (
      <ListItemButton onClick={() => onAddUser(exactEmailMatch)}>
        {getFullUserNameWithInstitution(exactEmailMatch)}
      </ListItemButton>
    );
  }

  const searchText = query.trim();
  if (isValidEmail(query)) {
    if (excludeEmails.includes(query.toLowerCase())) {
      return <>{query} has already been invited</>;
    }

    if (allowInviteByEmail) {
      return (
        <Typography>
          No matching user.{' '}
          <Typography
            component="span"
            sx={{ color: 'primary.main', cursor: 'pointer' }}
            onClick={() => onAddEmail(query)}
          >
            Invite {query} via email
          </Typography>
        </Typography>
      );
    }

    return <>No results found for &quot;{query}&quot;</>;
  }

  if (isEmailSearchOnly) {
    if (!searchText) {
      return <>No previous collaborators to show.</>;
    }

    if (searchText.includes('@')) {
      return <>Keep typing the full email address.</>;
    }

    if (searchText.length < minSearchLength) {
      return <>Type at least {minSearchLength} characters.</>;
    }

    return (
      <>
        No previous collaborators match &quot;{searchText}&quot;. Enter a full
        email address to find someone else.
      </>
    );
  }

  if (searchText.length < minSearchLength) {
    return <>Please type at least {minSearchLength} characters</>;
  }

  if (searchText.includes('@')) {
    return <>Keep typing a full email</>;
  }

  return (
    <>
      No results found for &quot;{query}&quot;. Try their full username or full
      email address.
    </>
  );
}

export default NoOptionsText;
