import { Info } from '@mui/icons-material';
import AddIcon from '@mui/icons-material/Add';
import {
  Autocomplete,
  Button,
  CircularProgress,
  DialogContent,
  IconButton,
  MenuItem,
  TextField,
  Tooltip,
} from '@mui/material';
import React, {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

import StyledDialog from 'components/common/StyledDialog';
import { FeatureContext } from 'context/FeatureContextProvider';
import { BasicUserDetails, FeatureId, Invite, UserRole } from 'generated/sdk';
import { useDataApi } from 'hooks/common/useDataApi';
import { isValidEmail, ValidEmailAddress } from 'utils/net';
import { getFullUserNameWithInstitution } from 'utils/user';
import withConfirm, { WithConfirmProps } from 'utils/withConfirm';

import NoOptionsText from './NoOptionsText';

type UserOrEmail = BasicUserDetails | ValidEmailAddress;

const keyOf = (u: UserOrEmail) =>
  typeof u === 'string' ? `email:${u.toLowerCase()}` : `id:${String(u.id)}`;

const isSameParticipants = (a: UserOrEmail[], b: UserOrEmail[]): boolean =>
  a.length === b.length && a.every((v, i) => keyOf(v) === keyOf(b[i]));

interface ProposalPeopleSelectorModalProps {
  modalOpen: boolean;
  title?: string;
  onClose?: () => void;
  onAddParticipants?: (data: {
    users: BasicUserDetails[];
    invites: Invite[];
  }) => void;
  excludeUserIds?: number[];
  excludeEmails?: string[];
  preset?: UserOrEmail[];
  multiple?: boolean;
  allowInviteByEmail?: boolean;
}

const categorizeSelectedItems = (items: UserOrEmail[]) => ({
  users: items.filter(
    (item): item is BasicUserDetails => typeof item !== 'string'
  ),
  invites: items.filter(
    (item): item is ValidEmailAddress => typeof item === 'string'
  ),
});

const MIN_SEARCH_LENGTH = 3;

function ProposalPeopleSelectorModal({
  modalOpen,
  title,
  onClose,
  onAddParticipants,
  excludeUserIds,
  excludeEmails,
  allowInviteByEmail = false,
  confirm,
  preset = [],
  multiple = true,
}: ProposalPeopleSelectorModalProps & WithConfirmProps) {
  const api = useDataApi();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [options, setOptions] = useState<BasicUserDetails[]>([]);
  const [exactEmailMatch, setExactEmailMatch] = useState<
    BasicUserDetails | undefined
  >();
  const [selectedItems, setSelectedItems] = useState<UserOrEmail[]>(preset);
  const isPendingSearch = useRef(false);
  const searchVersion = useRef(0);
  const featureContext = useContext(FeatureContext);
  const isEmailSearchOnly = !!featureContext.featuresMap.get(
    FeatureId.EMAIL_SEARCH
  )?.isEnabled;

  const labelText = isEmailSearchOnly
    ? 'Enter a full email address'
    : 'Name, email or username';

  const fetchUserSearchResults = useCallback(
    async (version: number) => {
      setExactEmailMatch(undefined);

      if (!query.trim().length) {
        const excludedUserIds = [
          ...(excludeUserIds ?? []),
          ...categorizeSelectedItems(selectedItems).users.map(
            (user) => user.id
          ),
        ];

        try {
          const { previousCollaborators } =
            await api().getPreviousCollaborators({
              subtractUsers: excludedUserIds,
            });
          if (version === searchVersion.current) {
            setOptions(previousCollaborators?.users || []);
          }
        } catch {
          if (version === searchVersion.current) {
            setOptions([]);
          }
        } finally {
          if (version === searchVersion.current) {
            isPendingSearch.current = false;
            setLoading(false);
          }
        }

        return;
      }

      if (
        query.trim().length < MIN_SEARCH_LENGTH ||
        (query.includes('@') && !isValidEmail(query))
      ) {
        setOptions([]);
        setLoading(false);
        isPendingSearch.current = false;

        return;
      }

      setOptions([]);
      setLoading(true);
      try {
        if (isValidEmail(query)) {
          setExactEmailMatch(undefined);
          const { basicUserDetailsByEmail } =
            await api().getBasicUserDetailsByEmail({
              email: query,
              role: UserRole.USER,
            });
          if (version !== searchVersion.current) {
            return;
          }
          const selectedUsers = categorizeSelectedItems(selectedItems).users;

          const userAlreadyExists =
            basicUserDetailsByEmail &&
            selectedUsers
              .map((user) => user.id)
              .concat(excludeUserIds ?? [])
              .includes(basicUserDetailsByEmail.id);

          if (userAlreadyExists === false) {
            setExactEmailMatch(basicUserDetailsByEmail || undefined);
          }
        } else {
          if (isEmailSearchOnly) {
            // Disallow partial name search
            return;
          }

          const excludedUserIds = [
            ...(excludeUserIds ?? []),
            ...categorizeSelectedItems(selectedItems).users.map(
              (user) => user.id
            ),
          ];

          const { users } = await api().getUsers({
            subtractUsers: excludedUserIds,
            searchText: query,
            userRole: UserRole.USER,
            first: 20,
          });

          if (version === searchVersion.current) {
            setOptions(users?.users || []);
          }
        }
      } catch {
        if (version === searchVersion.current) {
          setOptions([]);
        }
      } finally {
        if (version === searchVersion.current) {
          isPendingSearch.current = false;
          setLoading(false);
        }
      }
    },
    [api, query, excludeUserIds, selectedItems, isEmailSearchOnly]
  );

  // Debounce effect for search queries
  useEffect(() => {
    if (!modalOpen) {
      return;
    }

    const version = ++searchVersion.current;
    isPendingSearch.current = true;
    setLoading(true);
    setOptions([]);
    setExactEmailMatch(undefined);

    const debounceFetch = setTimeout(
      () => fetchUserSearchResults(version),
      300
    );

    return () => {
      clearTimeout(debounceFetch);
      searchVersion.current++;
    };
  }, [modalOpen, fetchUserSearchResults]);

  const addToSelectedItems = (user: UserOrEmail) => {
    setSelectedItems((prev) => (multiple ? [...prev, user] : [user]));

    setExactEmailMatch(undefined);
    setOptions([]);
    setQuery('');
  };

  const addValidEmailToSelection = (email: string) => {
    if (isValidEmail(email)) {
      const lowerCaseEmail = email.toLowerCase();

      /*
       * Duplicate invites are still possible at this point, as invites are
       * not fetched and therefore do not go through the associated duplicate
       * filtering.
       */
      if (
        excludeEmails
          ?.concat(categorizeSelectedItems(selectedItems).invites)
          .includes(lowerCaseEmail)
      ) {
        return;
      }

      addToSelectedItems(lowerCaseEmail);
    }
  };

  // Because we do not create Invite until the user submits the form, we need to construct an empty Invite object
  const constructInviteObject = (email: string): Invite => {
    return {
      email: email,
      claimedAt: null,
      createdAt: null,
      claimedByUserId: null,
      code: '',
      id: 0,
      createdByUserId: 0,
      isEmailSent: false,
      expiresAt: null,
      proposal: null,
    };
  };

  const handleSubmit = () => {
    const { users, invites } = categorizeSelectedItems(selectedItems);
    setQuery('');
    setSelectedItems([]);

    onAddParticipants?.({ users, invites: invites.map(constructInviteObject) });
  };

  const handleClose = () => {
    if (isSameParticipants(selectedItems, preset || []) === false) {
      confirm(
        async () => {
          onClose?.();

          return;
        },
        {
          title: 'Please confirm',
          description:
            'Are you sure you want to close the dialog? Your changes will be lost.',
        }
      )();

      return;
    }
    setQuery('');
    setSelectedItems([]);
    onClose?.();
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (
      event.key === 'Enter' ||
      event.key === ',' ||
      (event.key === ' ' && isValidEmail(query))
    ) {
      event.preventDefault();

      if (isPendingSearch.current) {
        return;
      }

      if (exactEmailMatch) {
        addToSelectedItems(exactEmailMatch);
        setExactEmailMatch(undefined);
      } else if (options.length === 1) {
        addToSelectedItems(options[0]);
      } else if (isValidEmail(query) && !isEmailSearchOnly) {
        addValidEmailToSelection(query);
      }
    }
  };

  const getOptionLabel = (option: UserOrEmail) =>
    isValidEmail(option)
      ? option
      : getFullUserNameWithInstitution(option) || '';

  const getOptionKey = (option: UserOrEmail) =>
    isValidEmail(option) ? option : option.id;

  const isLoading = loading || isPendingSearch.current;

  return (
    <StyledDialog
      open={modalOpen}
      fullWidth
      maxWidth="md"
      onClose={handleClose}
      title={title || (multiple ? 'Add Participant(s)' : 'Select Participant')}
      tooltip={
        isEmailSearchOnly && (
          <Tooltip
            title={
              <span>
                Click to see your previous collaborators or start typing to
                search by email address. Click a user to add them to the
                proposal.
              </span>
            }
          >
            <IconButton>
              <Info />
            </IconButton>
          </Tooltip>
        )
      }
      data-cy="participant-selector"
    >
      <DialogContent
        dividers
        sx={{ display: 'flex', flexDirection: 'row', gap: 2 }}
      >
        <Autocomplete
          multiple={multiple}
          fullWidth
          clearOnBlur={false}
          options={options}
          loading={isLoading}
          getOptionLabel={getOptionLabel}
          filterOptions={(availableOptions) => availableOptions}
          inputValue={multiple ? query : undefined}
          value={
            multiple
              ? selectedItems
              : selectedItems.length
                ? selectedItems[0]
                : undefined
          }
          onChange={(_, newValue) =>
            setSelectedItems(
              newValue
                ? multiple
                  ? (newValue as UserOrEmail[])
                  : [newValue as UserOrEmail]
                : []
            )
          }
          filterSelectedOptions
          onInputChange={(_, newValue) => {
            if (newValue !== query) {
              searchVersion.current++;
              isPendingSearch.current = true;
              setOptions([]);
              setExactEmailMatch(undefined);
              setQuery(newValue);
            }
          }}
          onKeyDown={handleKeyDown}
          data-cy="invite-user-autocomplete"
          renderInput={(params) => (
            <TextField
              {...params}
              label={labelText}
              helperText={
                isEmailSearchOnly
                  ? undefined
                  : 'Enter at least 3 characters of a name, or a full email address or username.'
              }
              variant="outlined"
              onKeyDown={(event: React.KeyboardEvent<HTMLInputElement>) => {
                if (event.key === 'Backspace') {
                  event.stopPropagation();
                }
              }}
              InputProps={{
                ...params.InputProps,
                endAdornment: (
                  <>
                    {isLoading && (
                      <CircularProgress color="inherit" size={20} />
                    )}
                    {params.InputProps.endAdornment}
                  </>
                ),
              }}
            />
          )}
          renderOption={(props, option) => (
            <MenuItem {...props} key={getOptionKey(option)}>
              {getOptionLabel(option)}
            </MenuItem>
          )}
          noOptionsText={
            !isLoading ? (
              <NoOptionsText
                query={query}
                onAddEmail={(email) =>
                  allowInviteByEmail
                    ? addValidEmailToSelection(email)
                    : undefined
                }
                exactEmailMatch={exactEmailMatch}
                onAddUser={(user) => {
                  multiple
                    ? addToSelectedItems(user)
                    : setSelectedItems([user]);
                }}
                excludeEmails={
                  excludeEmails?.concat(
                    categorizeSelectedItems(selectedItems).invites
                  ) || []
                }
                isEmailSearchOnly={isEmailSearchOnly}
                allowInviteByEmail={allowInviteByEmail}
              />
            ) : null
          }
        />

        <Button
          variant="contained"
          onClick={handleSubmit}
          sx={{ margin: '16px 0 8px 0' }}
          startIcon={<AddIcon />}
          disabled={
            !selectedItems.length ||
            isSameParticipants(selectedItems, preset || [])
          }
          data-cy="invite-user-submit-button"
        >
          {multiple ? 'Add' : 'Select'}
        </Button>
      </DialogContent>
    </StyledDialog>
  );
}

export default withConfirm(ProposalPeopleSelectorModal);
