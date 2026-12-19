import AddIcon from '@mui/icons-material/Add';
import Info from '@mui/icons-material/Info';
import Autocomplete from '@mui/material/Autocomplete';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import DialogContent from '@mui/material/DialogContent';
import IconButton from '@mui/material/IconButton';
import ListItemButton from '@mui/material/ListItemButton';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import React, {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  LISTBOX_MAX_HEIGHT,
  ListboxWithLoadMore,
  LoadMoreContext,
} from 'components/common/LoadMoreListbox';
import StyledDialog from 'components/common/StyledDialog';
import { FeatureContext } from 'context/FeatureContextProvider';
import { UserContext } from 'context/UserContextProvider';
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
const SEARCH_PAGE_SIZE = 20;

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
  const [searchOptions, setSearchOptions] = useState<BasicUserDetails[]>([]);
  const [searchTotalCount, setSearchTotalCount] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [previousCollaborators, setPreviousCollaborators] = useState<
    BasicUserDetails[] | null
  >();
  const [exactEmailMatch, setExactEmailMatch] =
    useState<BasicUserDetails | null>();
  const [selectedItems, setSelectedItems] = useState<UserOrEmail[]>(preset);
  const isPendingSearch = useRef(false);
  const searchVersion = useRef(0);
  const featureContext = useContext(FeatureContext);
  const { currentRole } = useContext(UserContext);
  const isEmailSearchOnly =
    currentRole !== UserRole.USER_OFFICER &&
    !!featureContext.featuresMap.get(FeatureId.EMAIL_SEARCH)?.isEnabled;
  const canInviteUnmatchedEmail =
    allowInviteByEmail &&
    !!featureContext.featuresMap.get(FeatureId.EMAIL_INVITE)?.isEnabled &&
    exactEmailMatch === null;
  const excludedInviteEmails = [
    ...(excludeEmails ?? []),
    ...categorizeSelectedItems(selectedItems).invites,
  ].map((email) => email.toLowerCase());

  const labelText = isEmailSearchOnly
    ? 'Search users by email address: ex. john@gmail.com'
    : 'Search users by name or email address: ex. John or john@gmail.com';

  const searchText = query.trim();
  const isEmailQuery = isValidEmail(query);
  const isNameQuery =
    searchText.length >= MIN_SEARCH_LENGTH && !searchText.includes('@');
  const showPreviousCollaborators =
    !searchText || (isEmailSearchOnly && isNameQuery);
  const shouldSearchUsers = isEmailQuery || (!isEmailSearchOnly && isNameQuery);
  const isSearchingUsers =
    shouldSearchUsers && (loading || isPendingSearch.current);
  const showLocalMatches =
    showPreviousCollaborators || (isNameQuery && isSearchingUsers);
  const nameTerms = searchText ? searchText.toLowerCase().split(/\s+/) : [];
  const options = showLocalMatches
    ? (previousCollaborators ?? []).filter(
        (user) =>
          !excludeUserIds?.includes(user.id) &&
          !selectedItems.some(
            (item) => typeof item !== 'string' && item.id === user.id
          ) &&
          nameTerms.every((term) =>
            [user.firstname, user.preferredname, user.lastname].some((name) =>
              name?.toLowerCase().includes(term)
            )
          )
      )
    : searchOptions;
  const isLoading = showPreviousCollaborators
    ? previousCollaborators === undefined
    : isSearchingUsers;
  const canLoadMore =
    !showLocalMatches &&
    !isEmailQuery &&
    !isSearchingUsers &&
    searchOptions.length < searchTotalCount;

  useEffect(() => {
    if (!modalOpen) {
      setPreviousCollaborators(undefined);

      return;
    }

    let active = true;
    api()
      .getPreviousCollaborators()
      .then(({ previousCollaborators }) => {
        if (active) {
          setPreviousCollaborators(previousCollaborators?.users ?? []);
        }
      })
      .catch(() => {
        // useDataApi reports the request error to the user.
        if (active) {
          setPreviousCollaborators(null);
        }
      });

    return () => {
      active = false;
    };
  }, [api, modalOpen]);

  const fetchUserSearchResults = useCallback(
    async (version: number) => {
      try {
        if (isValidEmail(query)) {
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

          if (!userAlreadyExists) {
            setExactEmailMatch(basicUserDetailsByEmail ?? null);
          }
        } else {
          const excludedUserIds = [
            ...(excludeUserIds ?? []),
            ...categorizeSelectedItems(selectedItems).users.map(
              (user) => user.id
            ),
          ];

          const { findUsers } = await api().findUsers({
            subtractUsers: excludedUserIds,
            searchText: query,
            userRole: UserRole.USER,
            first: SEARCH_PAGE_SIZE,
          });

          if (version === searchVersion.current) {
            setSearchOptions(findUsers?.users || []);
            setSearchTotalCount(findUsers?.totalCount ?? 0);
          }
        }
      } catch {
        if (version === searchVersion.current) {
          setSearchOptions([]);
          setSearchTotalCount(0);
        }
      } finally {
        if (version === searchVersion.current) {
          isPendingSearch.current = false;
          setLoading(false);
        }
      }
    },
    [api, query, excludeUserIds, selectedItems]
  );

  const loadMoreSearchResults = async () => {
    const version = searchVersion.current;
    setLoadingMore(true);
    try {
      const { findUsers } = await api().findUsers({
        subtractUsers: [
          ...(excludeUserIds ?? []),
          ...categorizeSelectedItems(selectedItems).users.map(
            (user) => user.id
          ),
        ],
        searchText: query,
        userRole: UserRole.USER,
        first: SEARCH_PAGE_SIZE,
        offset: searchOptions.length,
      });

      if (version === searchVersion.current) {
        setSearchOptions((previous) => [
          ...previous,
          ...(findUsers?.users ?? []).filter(
            (user) => !previous.some((option) => option.id === user.id)
          ),
        ]);
        setSearchTotalCount(findUsers?.totalCount ?? 0);
      }
    } finally {
      setLoadingMore(false);
    }
  };

  // Debounce effect for search queries
  useEffect(() => {
    if (!modalOpen || !shouldSearchUsers) {
      return;
    }

    const version = ++searchVersion.current;
    isPendingSearch.current = true;
    setLoading(true);
    setSearchOptions([]);
    setExactEmailMatch(undefined);

    const debounceFetch = setTimeout(
      () => fetchUserSearchResults(version),
      300
    );

    return () => {
      clearTimeout(debounceFetch);
      searchVersion.current++;
    };
  }, [modalOpen, shouldSearchUsers, fetchUserSearchResults]);

  const addToSelectedItems = (user: UserOrEmail) => {
    setSelectedItems((prev) => (multiple ? [...prev, user] : [user]));

    setExactEmailMatch(undefined);
    setSearchOptions([]);
    setQuery('');
  };

  const addValidEmailToSelection = (email: string) => {
    if (canInviteUnmatchedEmail && email === query && isValidEmail(email)) {
      const lowerCaseEmail = email.toLowerCase();

      if (excludedInviteEmails.includes(lowerCaseEmail)) {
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

      if (isLoading) {
        return;
      }

      if (exactEmailMatch) {
        addToSelectedItems(exactEmailMatch);
        setExactEmailMatch(undefined);
      } else if (options.length === 1) {
        addToSelectedItems(options[0]);
      } else if (canInviteUnmatchedEmail) {
        addValidEmailToSelection(query);
      }
    }
  };

  const getOptionLabel = (option: UserOrEmail | UserOrEmail[]) =>
    Array.isArray(option)
      ? ''
      : isValidEmail(option)
        ? option
        : getFullUserNameWithInstitution(option) || '';

  const getOptionKey = (option: UserOrEmail | UserOrEmail[]) =>
    Array.isArray(option) ? '' : isValidEmail(option) ? option : option.id;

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
                Search previous collaborators by name. Enter a full email
                address to find someone else.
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
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          gap: 2,
        }}
      >
        <LoadMoreContext.Provider
          value={{
            canLoadMore,
            isLoadingMore: loadingMore,
            onLoadMore: loadMoreSearchResults,
          }}
        >
          <Autocomplete
            slotProps={{
              listbox: {
                component: ListboxWithLoadMore,
                style: { maxHeight: LISTBOX_MAX_HEIGHT },
              },
            }}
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
                setSearchOptions([]);
                setExactEmailMatch(undefined);
                setQuery(newValue);
              }
            }}
            onKeyDown={handleKeyDown}
            data-cy="invite-user-autocomplete"
            renderInput={(params) => (
              <TextField
                {...params}
                label={
                  isEmailSearchOnly
                    ? 'Search by email address'
                    : 'Search by name or email address'
                }
                helperText={labelText}
                variant="outlined"
                margin="none"
                onKeyDown={(event: React.KeyboardEvent<HTMLInputElement>) => {
                  if (event.key === 'Backspace') {
                    event.stopPropagation();
                  }
                }}
                slotProps={{
                  ...params.slotProps,
                  input: {
                    ...params.slotProps.input,
                    endAdornment: (
                      <>
                        {isLoading && (
                          <CircularProgress color="inherit" size={20} />
                        )}
                        {params.slotProps.input.endAdornment}
                      </>
                    ),
                  },
                }}
              />
            )}
            renderOption={(props, option) => (
              <ListItemButton
                {...props}
                component="li"
                key={getOptionKey(option)}
              >
                {getOptionLabel(option)}
              </ListItemButton>
            )}
            noOptionsText={
              !isLoading ? (
                <NoOptionsText
                  query={query}
                  onAddEmail={addValidEmailToSelection}
                  exactEmailMatch={exactEmailMatch ?? undefined}
                  onAddUser={(user) => {
                    multiple
                      ? addToSelectedItems(user)
                      : setSelectedItems([user]);
                  }}
                  excludeEmails={excludedInviteEmails}
                  isEmailSearchOnly={isEmailSearchOnly}
                  allowInviteByEmail={canInviteUnmatchedEmail}
                />
              ) : null
            }
          />
        </LoadMoreContext.Provider>

        <Button
          variant="contained"
          onClick={handleSubmit}
          sx={{
            marginBottom: 1,
            minHeight: { sm: 56 },
            alignSelf: { xs: 'flex-end', sm: 'flex-start' },
          }}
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
