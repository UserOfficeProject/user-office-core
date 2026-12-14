import {
  Column,
  OrderByCollection,
  Query,
  QueryResult,
} from '@material-table/core';
import DoneAllIcon from '@mui/icons-material/DoneAll';
import GridOnIcon from '@mui/icons-material/GridOn';
import Info from '@mui/icons-material/Info';
import Visibility from '@mui/icons-material/Visibility';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import {
  getTranslation,
  ResourceId,
} from '@user-office-software/duo-localisation';
import { Form, Formik } from 'formik';
import { t, TFunction } from 'i18next';
import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useSearchParams } from 'react-router-dom';

import i18n from 'i18n';

import MaterialTableCore from 'components/common/MaterialTable';
import PromptIfDirty from 'components/common/PromptIfDirty';
import { parseInstrumentQuery } from 'components/common/proposalFilters/InstrumentFilter';
import { parseStatusQuery } from 'components/common/proposalFilters/StatusFilter';
import StyledDialog from 'components/common/StyledDialog';
import Editor from 'components/common/TinyEditor';
import UOLoader from 'components/common/UOLoader';
import ProposalReviewContent, {
  PROPOSAL_MODAL_TAB_NAMES,
} from 'components/review/ProposalReviewContent';
import ProposalReviewModal from 'components/review/ProposalReviewModal';
import { UserContext } from 'context/UserContextProvider';
import {
  PaginationSortDirection,
  ProposalsFilter,
  SettingsId,
  UserRole,
  WorkflowType,
} from 'generated/sdk';
import { graphql } from 'gql';
import { useFormattedDateTime } from 'hooks/admin/useFormattedDateTime';
import { useCheckAccess } from 'hooks/common/useCheckAccess';
import { useQuery } from 'hooks/common/useQuery';
import { useInstrumentsMinimalData } from 'hooks/instrument/useInstrumentsMinimalData';
import { useDownloadXLSXProposal } from 'hooks/proposal/useDownloadXLSXProposal';
import { ProposalViewData } from 'hooks/proposal/useProposalsCoreData';
import { useStatusesData } from 'hooks/settings/useStatusesData';
import { useTechniqueProposalsTechniquesData } from 'hooks/technique/useTechniqueProposalsTechniquesData';
import {
  StyledButtonContainer,
  StyledPaper,
  StyledContainer,
} from 'styles/StyledComponents';
import {
  addColumns,
  fromArrayToCommaSeparated,
  setSortDirectionOnSortField,
} from 'utils/helperFunctions';
import { tableIcons } from 'utils/materialIcons';
import useDataApiWithFeedback from 'utils/useDataApiWithFeedback';
import { getPreferredNameWithLastname } from 'utils/user';
import withConfirm, { WithConfirmType } from 'utils/withConfirm';

import ProposalScientistComment from './ProposalScientistComment';
import TechniqueProposalFilterBar from './TechniqueProposalFilterBar';
import TechniqueProposalNotice from './TechniqueProposalNotice';
import { useTechniqueProposalInstrumentsData } from './useTechniqueProposalInstrumentsData';

const TechniqueProposalTableCallsQuery = graphql(`
  query TechniqueProposalTable_Calls($instrumentIds: [Int!]) {
    calls(
      filter: { proposalStatus: "QUICK_REVIEW", instrumentIds: $instrumentIds }
      sortField: "call_id"
      sortDirection: desc
    ) {
      id
      shortCode
    }
  }
`);

const TechniqueProposalTable = ({ confirm }: { confirm: WithConfirmType }) => {
  const tableRef = React.useRef<MaterialTableCore<ProposalViewData>>(undefined);
  const refreshTableData = useCallback(() => {
    tableRef.current?.onQueryChange({});
  }, []);
  const [searchParams, setSearchParams] = useSearchParams({});
  const { currentRole, roles, currentRoleId } = useContext(UserContext);
  const [tableData, setTableData] = useState<ProposalViewData[]>([]);
  const [isRejectionCommentModalOpen, setRejectionCommentModalOpen] =
    useState(false);
  const [unsuccessfullPK, setUnsuccessfullPK] = useState(-1);
  const [unsuccessfullWorkflowID, setUnsuccessfullWorkflowID] = useState(-1);
  const {
    statuses: proposalStatuses,
    loadingStatuses: loadingProposalStatuses,
  } = useStatusesData(WorkflowType.PROPOSAL);

  const { techniques, loadingTechniques } =
    useTechniqueProposalsTechniquesData();

  const {
    instruments: instrumentsMinimal,
    loadingInstruments: loadingInstrumentsMinimal,
  } = useInstrumentsMinimalData();

  const instrumentIds = useMemo(() => {
    if (currentRole === UserRole.USER_OFFICER) {
      if (loadingInstrumentsMinimal || !instrumentsMinimal) return [];

      return instrumentsMinimal.map((i) => i.id);
    } else {
      if (loadingTechniques || !techniques) return [];

      return techniques.flatMap((t) => t.instruments.map((i) => i.id));
    }
  }, [
    loadingTechniques,
    techniques,
    loadingInstrumentsMinimal,
    instrumentsMinimal,
  ]);

  const relevantTechniques =
    currentRole === UserRole.USER_OFFICER
      ? techniques.filter((t) =>
          t.instruments
            .map((ti) => ti.id)
            .some((i) => instrumentsMinimal.map((im) => im.id).includes(i))
        )
      : techniques;

  const isOfficerRole = currentRole === UserRole.USER_OFFICER;
  const { data: callsData, loading: loadingCalls } = useQuery(
    TechniqueProposalTableCallsQuery,
    { instrumentIds: isOfficerRole ? [] : instrumentIds },
    { skip: !isOfficerRole && instrumentIds.length === 0 }
  );
  const calls = useMemo(() => callsData?.calls ?? [], [callsData]);

  const callId = useMemo(() => {
    const callParam = searchParams.get('call');
    if (callParam) return Number(callParam);
    if (calls && calls.length > 0) return calls[0].id;

    return null;
  }, [calls, searchParams]);

  // Only show instruments in the user's techniques
  const { allInstruments, techniqueInstruments, loadingInstruments } =
    useTechniqueProposalInstrumentsData(techniques);
  const { toFormattedDateTime } = useFormattedDateTime({
    settingsFormatToUse: SettingsId.DATE_TIME_FORMAT,
  });

  const isUserOfficer = useCheckAccess([UserRole.USER_OFFICER]);
  const instrument = searchParams.get('instrument');
  const technique = searchParams.get('technique');
  const proposalId = searchParams.get('proposalId');
  const to = searchParams.get('to');
  const from = searchParams.get('from');
  const proposalStatusId = searchParams.get('status');
  const search = searchParams.get('search');
  const selection = searchParams.getAll('selection');
  const sortField = searchParams.get('sortField');
  const sortDirection = searchParams.get('sortDirection');
  const page = searchParams.get('page');
  const pageSize = searchParams.get('pageSize');
  const reviewModal = searchParams.get('reviewModal');

  const { api } = useDataApiWithFeedback();
  const [totalCount, setTotalCount] = useState(0);
  const allPrefetchedProposalsSelected =
    totalCount === searchParams.getAll('selection').length;
  const [allProposalSelectionLoading, setAllProposalSelectionLoading] =
    useState(false);

  enum StatusCode {
    DRAFT = 'DRAFT',
    SUBMITTED_LOCKED = 'SUBMITTED_LOCKED',
    UNDER_REVIEW = 'UNDER_REVIEW',
    APPROVED = 'APPROVED',
    UNSUCCESSFUL = 'UNSUCCESSFUL',
    FINISHED = 'FINISHED',
    EXPIRED = 'EXPIRED',
  }

  const techPropStatusCodes = [
    StatusCode.DRAFT,
    StatusCode.SUBMITTED_LOCKED,
    StatusCode.UNDER_REVIEW,
    StatusCode.APPROVED,
    StatusCode.UNSUCCESSFUL,
    StatusCode.FINISHED,
    ...(currentRole === UserRole.USER_OFFICER ? [StatusCode.EXPIRED] : []),
  ];

  const techPropStatuses = proposalStatuses.filter((ps) =>
    techPropStatusCodes.includes(ps.id as StatusCode)
  );

  // Use a consistent order representing the technique proposal flow
  techPropStatuses.sort((a, b) => {
    return (
      techPropStatusCodes.indexOf(a.id as StatusCode) -
      techPropStatusCodes.indexOf(b.id as StatusCode)
    );
  });

  const excludedStatusIds = proposalStatuses
    .filter((status) => !techPropStatusCodes.includes(status.id as StatusCode))
    .map((status) => status.id);

  const [proposalFilter, setProposalFilter] = useState<ProposalsFilter>({
    callId,
    instrumentFilter: {
      instrumentIds: parseInstrumentQuery(instrument),
      showAllProposals: !instrument,
      showMultiInstrumentProposals: instrument === 'multi',
    },
    techniqueFilter: {
      techniqueId: technique ? +technique : null,
      showAllProposals: !technique,
      showMultiTechniqueProposals: false,
    },
    dateFilter: {
      to: to ? to : null,
      from: from ? from : null,
    },
    referenceNumbers: proposalId ? [proposalId] : undefined,
    proposalStatusId: parseStatusQuery(proposalStatusId),
    text: search,
    excludeProposalStatusIds: excludedStatusIds,
  });

  const currentRoleTags = roles.find((r) => currentRoleId === r.id)!.tags;
  const currentRoleFirstTagName = currentRoleTags?.length
    ? `${currentRoleTags[0].name}.`
    : '';

  const lastProcessedCallId = useRef<number | null>(null);
  useEffect(() => {
    if (callId !== lastProcessedCallId.current) {
      lastProcessedCallId.current = callId;

      setSearchParams((prev) => {
        if (callId) {
          prev.set('call', callId.toString());
        } else {
          prev.delete('call');
        }

        return prev;
      });
      setProposalFilter((prev) => ({ ...prev, callId }));
      refreshTableData();
    }
  }, [callId, setSearchParams, setProposalFilter, refreshTableData]);

  const RowActionButtons = (rowData: ProposalViewData) => {
    const [, setSearchParams] = useSearchParams();

    return (
      <Tooltip title="View proposal">
        <IconButton
          data-cy="view-proposal"
          onClick={() => {
            setSearchParams((searchParams) => {
              searchParams.set('reviewModal', rowData.primaryKey.toString());

              return searchParams;
            });
          }}
        >
          <Visibility />
        </IconButton>
      </Tooltip>
    );
  };

  const cellStyleSpecs = {
    whiteSpace: 'nowrap',
    maxWidth: '400px',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  };

  let columns: Column<ProposalViewData>[] = [
    {
      title: 'Actions',
      cellStyle: { minWidth: 120 },
      sorting: false,
      removable: false,
      field: 'rowActionButtons',
      render: RowActionButtons,
    },
    {
      title: 'Proposal ID',
      field: 'proposalId',
    },
    {
      title: 'Title',
      field: 'title',
      ...{ width: 'auto' },
      cellStyle: cellStyleSpecs,
    },
    {
      title: 'Principal Investigator',
      field: 'principalInvestigator',
      sorting: false,
      render: (proposalView: ProposalViewData) => {
        if (proposalView.principalInvestigator) {
          return getPreferredNameWithLastname(
            proposalView.principalInvestigator
          );
        }

        return '';
      },
      cellStyle: cellStyleSpecs,
      customFilterAndSearch: () => true,
    },
    {
      title: 'PI Email',
      field: 'principalInvestigator.email',
      sorting: false,
      emptyValue: '-',
    },
    {
      title: 'Submitted date',
      field: 'submittedDate',
      render: (proposalView: ProposalViewData) => {
        if (proposalView.submittedDate) {
          return toFormattedDateTime(proposalView.submittedDate);
        }
      },
      ...{ width: 'auto' },
    },
  ];

  const assignProposalsToInstruments = async (
    instrument: number | null,
    proposalPk: number
  ): Promise<void> => {
    if (instrument) {
      await api({
        toastSuccessMessage: `Proposal/s assigned to the selected ${i18n.format(
          t('instrument'),
          'lowercase'
        )} successfully!`,
      }).assignTechniqueProposalsToInstruments({
        proposalPks: [proposalPk],
        instrumentIds: [instrument],
      });
    }

    refreshTableData();
  };

  const updateProposalStatus = async (
    proposalPk: number,
    workflowStatusId: number,
    statusActionsWorkflowConnectionId?: number
  ) => {
    return await api({
      toastSuccessMessage: 'Proposal status updated successfully!',
    })
      .changeTechniqueProposalsStatus({
        workflowStatusId: workflowStatusId,
        proposalPks: [proposalPk],
        statusActionsWorkflowConnectionId,
      })
      .then((results) => {
        refreshTableData();

        return results;
      });
  };

  const handleStatusChange = (
    value: string,
    workflowId: number,
    primaryKey: number,
    comment: string
  ) => {
    if (value) {
      confirm(
        async () => {
          await api()
            .getWorkflowStatuses({
              workflowId: workflowId,
            })
            .then(({ workflowStatuses }) => {
              const selectedWorkflowStatus = workflowStatuses?.find(
                (s) => s.statusId === value
              );
              if (!selectedWorkflowStatus) {
                throw new Error('Selected workflow status not found');
              }

              return api()
                .getWorkflow({
                  workflowId: workflowId,
                  entityType: WorkflowType.PROPOSAL,
                })
                .then(({ workflow }) => {
                  const connectionsWithActions =
                    workflow?.connections.filter(
                      (conn) =>
                        conn.nextWorkflowStatusId ===
                          selectedWorkflowStatus.workflowStatusId &&
                        conn.statusActions &&
                        conn.statusActions.length > 0
                    ) || [];

                  const statusActionsWorkflowConnectionId =
                    connectionsWithActions.length === 1
                      ? connectionsWithActions[0].id
                      : undefined;
                  if (value === StatusCode.UNSUCCESSFUL && comment != '') {
                    return api({
                      toastSuccessMessage:
                        'Proposal rejection comment successfully created',
                    })
                      .createProposalRejectionComment({
                        proposalPk: primaryKey,
                        comment: comment ?? '',
                      })
                      .then(() => {
                        return updateProposalStatus(
                          primaryKey,
                          selectedWorkflowStatus.workflowStatusId,
                          statusActionsWorkflowConnectionId
                        );
                      });
                  } else
                    return updateProposalStatus(
                      primaryKey,
                      selectedWorkflowStatus.workflowStatusId,
                      statusActionsWorkflowConnectionId
                    );
                });
            });
        },
        {
          title: 'Change status',
          description: 'Are you sure you want to change this status?',
          confirmationText: 'Yes',
          cancellationText: 'Cancel',
        }
      )();
    }
    setRejectionCommentModalOpen(false);
    setUnsuccessfullPK(-1);
    setUnsuccessfullWorkflowID(-1);
  };

  const instrumentManagementColumns = (
    t: TFunction<'translation', undefined>
  ) => [
    {
      title: (
        <>
          <span>
            {t('instrument')}
            <Tooltip
              title={
                <span>
                  <p>Tips: </p>
                  <p>
                    1. Change the status of a proposal to Under Review to enable
                    experimental area selection.
                  </p>
                  <p>
                    2. Once a proposal is marked as Approved / Unsuccessful /
                    Finished, the selected experimental area cannot be changed.
                  </p>
                </span>
              }
            >
              <IconButton>
                <Info />
              </IconButton>
            </Tooltip>
          </span>
        </>
      ),
      field: 'instruments.name',
      sorting: false,
      render: (rowData: ProposalViewData) => {
        if (loadingProposalStatuses) {
          return <UOLoader style={{ marginLeft: '50%', marginTop: '20px' }} />;
        }

        const techIds = rowData.techniques?.map((technique) => technique.id);
        let instruments = Array.from(
          new Map(
            techniques
              .filter((technique) => techIds?.includes(technique.id))
              .flatMap((technique) => technique.instruments)
              .map((instrument) => [instrument.id, instrument])
          ).values()
        );

        const fieldValue = rowData.instruments?.map(
          (instrument) => instrument.id
        )[0];

        const selectedValue: number | undefined = fieldValue ? fieldValue : 0;

        const selectedStatus = proposalStatuses.find(
          (ps) => ps.name === rowData.statusName
        )?.id;

        const shouldBeUneditable =
          !isUserOfficer && selectedStatus !== StatusCode.UNDER_REVIEW;

        const currentInstrument = rowData.instruments?.[0];
        const isCurrentInstrumentInList = instruments.some(
          (inst) => inst.id === fieldValue
        );

        /*
          When an instrument has been removed from a technique (i.e. it is
          no longer available for selection), make sure that it still displays
          as the current instrument on proposals that already have it assigned.
        */
        if (currentInstrument && !isCurrentInstrumentInList) {
          const missingInst = allInstruments.find(
            (inst) => inst.id === currentInstrument.id
          ) || {
            id: currentInstrument.id,
            name: 'Unknown',
            shortCode: '',
            description: '',
          };

          instruments = [missingInst, ...instruments];
        }

        // Always show the current instrument at the top of the dropdown
        instruments.forEach(function (instrument, i) {
          if (fieldValue && instrument.id === fieldValue) {
            instruments.splice(i, 1);
            instruments.unshift(instrument);
          }
        });

        //Filter instruments not available to a User Officer with a derived role whilst preserving the current instruemnt
        if (currentRole === UserRole.USER_OFFICER) {
          const currentInst = fieldValue ? [instruments[0]] : [];
          instruments = Array.from(
            new Set(
              currentInst.concat(
                instruments.filter((i) =>
                  techniqueInstruments.map((ti) => ti.id).includes(i.id)
                )
              )
            ).values()
          );
        }

        return shouldBeUneditable ? (
          instruments.find((i) => i.id === fieldValue)?.name
        ) : (
          <>
            <FormControl fullWidth>
              <Select
                id="instrument-selection"
                aria-labelledby="instrument-select-label"
                onChange={(e) => {
                  if (e.target.value) {
                    confirm(
                      () => {
                        assignProposalsToInstruments(
                          +e.target.value,
                          rowData.primaryKey
                        );
                      },
                      {
                        title: 'Change instrument',
                        description:
                          'Are you sure you want to change this instrument?',
                        confirmationText: 'Yes',
                        cancellationText: 'Cancel',
                      }
                    )();
                  }
                }}
                value={selectedValue}
                data-cy="instrument-dropdown"
              >
                {instruments &&
                  instruments.map((instrument) => (
                    <MenuItem key={instrument.id} value={instrument.id}>
                      {instrument.name}
                    </MenuItem>
                  ))}
              </Select>
            </FormControl>
          </>
        );
      },
      customFilterAndSearch: () => true,
    },
  ];

  const statusColumn = () => [
    {
      title: (
        <>
          <span>
            Status
            <Tooltip
              title={
                <span>
                  <p>Tips: </p>
                  <p>
                    1. Change the status of a proposal to Under Review to enable
                    experimental area selection.
                  </p>
                  <p>
                    2. Status can be changed to Unsuccessful, or Approved after
                    an experimental area is selected.
                  </p>
                  <p>
                    3. Once a proposal is marked as Approved / Unsuccessful /
                    Finished, the selected experimental area cannot be changed.
                  </p>
                  <p>
                    4. Further status changes are not allowed once a proposal is
                    marked as Unsuccessful.
                  </p>
                  <p>
                    5. Status of Approved proposals can be changed to
                    Unsuccessful / Finished.
                  </p>
                  <p>
                    6. Finished status can be marked only for Approved
                    proposals.
                  </p>
                </span>
              }
            >
              <IconButton>
                <Info />
              </IconButton>
            </Tooltip>
          </span>
        </>
      ),
      field: 'statusName',
      sorting: false,
      render: (rowData: ProposalViewData) => {
        if (loadingProposalStatuses) {
          return <UOLoader style={{ marginLeft: '50%', marginTop: '20px' }} />;
        }

        const fieldValue = proposalStatuses.find(
          (ps) => ps.name === rowData.statusName
        );

        // Disallow setting submitted or draft status, unless user officer
        let availableStatuses;
        if (isUserOfficer) {
          availableStatuses = techPropStatuses;
        } else {
          availableStatuses = techPropStatuses.filter(
            (status) =>
              status.id !== StatusCode.SUBMITTED_LOCKED &&
              status.id !== StatusCode.DRAFT &&
              status.id !== StatusCode.EXPIRED
          );
        }

        techPropStatuses.sort((a, b) => {
          return (
            techPropStatusCodes.indexOf(a.id as StatusCode) -
            techPropStatusCodes.indexOf(b.id as StatusCode)
          );
        });

        // Always show the current status at the top of the dropdown
        if (fieldValue) {
          const currentIndex = availableStatuses.findIndex(
            (status) => status.id === fieldValue.id
          );
          if (currentIndex > -1) {
            availableStatuses.splice(currentIndex, 1);
          }
          availableStatuses.unshift(fieldValue);
        }

        const isInstrumentAbsent = (rowData.instruments?.length ?? 0) === 0;

        const status = {
          isDraft: fieldValue?.id === StatusCode.DRAFT,
          isSubmitted: fieldValue?.id === StatusCode.SUBMITTED_LOCKED,
          isUnsuccessful: fieldValue?.id === StatusCode.UNSUCCESSFUL,
          isApproved: fieldValue?.id === StatusCode.APPROVED,
          isFinished: fieldValue?.id === StatusCode.FINISHED,
          isExpired: fieldValue?.id === StatusCode.EXPIRED,
        };

        const shouldDisableUnderReview =
          status.isApproved || status.isUnsuccessful;

        const shouldDisableApproved = status.isSubmitted || isInstrumentAbsent;

        const shouldDisableUnsuccessful = status.isSubmitted;

        const shouldDisableFinished = !status.isApproved || isInstrumentAbsent;

        const shouldBeUneditable =
          !isUserOfficer &&
          (status.isDraft ||
            status.isFinished ||
            status.isUnsuccessful ||
            status.isExpired);

        return shouldBeUneditable ? (
          fieldValue?.name
        ) : (
          <>
            <FormControl fullWidth>
              <Select
                id="status-selection"
                aria-labelledby="status-select-label"
                onChange={(e) => {
                  if (e.target.value === StatusCode.UNSUCCESSFUL) {
                    setUnsuccessfullPK(rowData.primaryKey);
                    setUnsuccessfullWorkflowID(rowData.workflowId);
                    setRejectionCommentModalOpen(true);
                  } else {
                    handleStatusChange(
                      e.target.value,
                      rowData.workflowId,
                      rowData.primaryKey,
                      ''
                    );
                  }
                }}
                value={fieldValue?.id}
                data-cy="status-dropdown"
              >
                {availableStatuses &&
                  availableStatuses.map((status) => (
                    <MenuItem
                      key={status.id}
                      value={status.id}
                      disabled={
                        !isUserOfficer &&
                        ((status.id === StatusCode.APPROVED &&
                          shouldDisableApproved) ||
                          (status.id === StatusCode.FINISHED &&
                            shouldDisableFinished) ||
                          (status.id === StatusCode.UNDER_REVIEW &&
                            shouldDisableUnderReview) ||
                          (status.id === StatusCode.UNSUCCESSFUL &&
                            shouldDisableUnsuccessful))
                      }
                    >
                      {status.name}
                    </MenuItem>
                  ))}
              </Select>
            </FormControl>
          </>
        );
      },
      customFilterAndSearch: () => true,
    },
  ];

  const techniquesColumns = () => [
    {
      title: i18n.t(`${currentRoleFirstTagName}Technique`),
      field: 'technique.name',
      sorting: false,
      render: (rowData: ProposalViewData) =>
        fromArrayToCommaSeparated(
          rowData.techniques?.map((technique) => technique.name)
        ),
      customFilterAndSearch: () => true,
      cellStyle: cellStyleSpecs,
    },
  ];

  addColumns(columns, instrumentManagementColumns(t));
  addColumns(columns, techniquesColumns());
  addColumns(columns, statusColumn());

  columns = setSortDirectionOnSortField(
    columns,
    sortField,
    sortDirection == PaginationSortDirection.ASC
      ? PaginationSortDirection.ASC
      : sortDirection == PaginationSortDirection.DESC
        ? PaginationSortDirection.DESC
        : undefined
  );

  const fetchRemoteProposalsData = (tableQuery: Query<ProposalViewData>) =>
    new Promise<QueryResult<ProposalViewData>>((resolve, reject) => {
      const selectedCallId = callId ?? proposalFilter.callId;
      if (!selectedCallId) {
        resolve({
          data: [],
          page: tableQuery.page,
          totalCount: 0,
        });

        return;
      }
      const [orderBy] = tableQuery.orderByCollection;
      try {
        const {
          callId,
          callIds,
          instrumentFilter,
          techniqueFilter,
          proposalStatusId,
          text,
          referenceNumbers,
          dateFilter,
        } = proposalFilter;

        const result: {
          proposals: ProposalViewData[] | undefined;
          totalCount: number;
        } = { proposals: undefined, totalCount: 0 };
        api()
          .getTechniqueScientistProposals({
            filter: {
              callId,
              callIds,
              instrumentFilter,
              techniqueFilter,
              proposalStatusId,
              text,
              referenceNumbers,
              dateFilter,
              excludeProposalStatusIds:
                currentRole === UserRole.INSTRUMENT_SCIENTIST
                  ? [StatusCode.EXPIRED]
                  : [],
            },
            sortField: orderBy?.orderByField,
            sortDirection:
              orderBy?.orderDirection == PaginationSortDirection.ASC
                ? PaginationSortDirection.ASC
                : orderBy?.orderDirection == PaginationSortDirection.DESC
                  ? PaginationSortDirection.DESC
                  : undefined,
            first: tableQuery.pageSize,
            offset: tableQuery.page * tableQuery.pageSize,
            searchText: tableQuery.search,
          })
          .then((data) => {
            result.totalCount =
              data.techniqueScientistProposals?.totalCount || 0;

            return data.techniqueScientistProposals?.proposals.map(
              (proposal) => {
                return {
                  ...proposal,
                  status: proposal.submitted ? 'Submitted' : 'Open',
                  finalStatus: getTranslation(
                    proposal.finalStatus as ResourceId
                  ),
                } as ProposalViewData;
              }
            );
          })
          .then((proposals) => {
            result.proposals = proposals;

            if (result.proposals === undefined) {
              return;
            }
            const tableData =
              result.proposals.map((proposal) => {
                const selection = new Set(searchParams.getAll('selection'));
                const proposalData = {
                  ...proposal,
                  id: proposal.proposalId,
                  status: proposal.submitted ? 'Submitted' : 'Open',
                  technicalReviews: proposal.technicalReviews?.map(
                    (technicalReview) => ({
                      ...technicalReview,
                      status: getTranslation(
                        technicalReview.status as ResourceId
                      ),
                    })
                  ),
                  finalStatus: getTranslation(
                    proposal.finalStatus as ResourceId
                  ),
                } as ProposalViewData;

                if (searchParams.getAll('selection').length > 0) {
                  return {
                    ...proposalData,
                    tableData: {
                      checked: selection.has(proposal.primaryKey.toString()),
                    },
                  };
                } else {
                  return proposalData;
                }
              }) || [];

            setTableData(tableData);
            setTotalCount(result?.totalCount || 0);

            resolve({
              data: tableData,
              page: tableQuery.page,
              totalCount: result.totalCount,
            });
          })
          .catch((error) => {
            reject(error);
          });
      } catch (error) {
        reject(error);
      }
    });

  const handleSortOrderChange = (orderByCollection: OrderByCollection[]) => {
    const [orderBy] = orderByCollection;
    setSearchParams((searchParam) => {
      searchParam.delete('sortField');
      searchParam.delete('sortDirection');
      if (orderBy?.orderByField != null && orderBy?.orderDirection != null) {
        searchParam.set('sortField', orderBy?.orderByField);
        searchParam.set('sortDirection', orderBy?.orderDirection);
      }

      return searchParam;
    });
  };

  const handleFilterChange = (filter: ProposalsFilter) => {
    const updatedFilter = { ...filter };
    if (filter.callId != null) {
      if (filter.callId === 0) {
        updatedFilter.callId = null;
        updatedFilter.callIds = calls?.map((call) => call.id) || [];
      } else {
        updatedFilter.callIds = [filter.callId as number];
      }
    }

    setProposalFilter(updatedFilter);
    refreshTableData();
  };

  const handleSearchChange = (searchText: string) => {
    searchParams.set('search', searchText ? searchText : '');
    searchParams.set('page', searchText ? '0' : page || '');
  };
  const techPropPanelDetails = React.useCallback(
    ({ rowData }: Record<'rowData', ProposalViewData>) => {
      return <ProposalScientistComment proposalPk={rowData.primaryKey} />;
    },
    []
  );

  const ExportIcon = () => <GridOnIcon />;
  const downloadXLSXProposal = useDownloadXLSXProposal();

  const fetchProposalCoreBasicData = async () => {
    const {
      callId,
      callIds,
      instrumentFilter,
      techniqueFilter,
      proposalStatusId,
      text,
      referenceNumbers,
      dateFilter,
      excludeProposalStatusIds,
    } = proposalFilter;

    const result: {
      proposals: ProposalViewData[] | undefined;
      totalCount: number;
    } = { proposals: undefined, totalCount: 0 };

    result.proposals = await api()
      .getTechniqueScientistProposalsBasic({
        filter: {
          callId,
          instrumentFilter,
          callIds,
          techniqueFilter,
          proposalStatusId,
          text,
          referenceNumbers,
          dateFilter,
          ...(currentRole === UserRole.INSTRUMENT_SCIENTIST ||
          currentRole === UserRole.USER_OFFICER
            ? { excludeProposalStatusIds: excludeProposalStatusIds }
            : {}),
        },
        searchText: searchParams.get('search'),
      })
      .then((data) => {
        result.totalCount = data.techniqueScientistProposals?.totalCount || 0;

        return data.techniqueScientistProposals?.proposals.map((proposal) => {
          return {
            ...proposal,
            status: proposal.submitted ? 'Submitted' : 'Open',
            finalStatus: getTranslation(proposal.finalStatus as ResourceId),
          } as ProposalViewData;
        });
      });

    return result;
  };

  const proposalToReview = tableData.find(
    (proposal) =>
      (reviewModal != null && proposal.primaryKey === +reviewModal) ||
      (proposalId != null && proposal.proposalId === proposalId)
  );

  const userOfficerProposalReviewTabs = [
    PROPOSAL_MODAL_TAB_NAMES.PROPOSAL_INFORMATION,
  ];

  return (
    <>
      <TechniqueProposalNotice />
      <StyledContainer maxWidth={false}>
        <StyledPaper data-cy="technique-proposals-table">
          <ProposalReviewModal
            title={`View proposal: ${proposalToReview?.title} (${proposalToReview?.proposalId})`}
            proposalReviewModalOpen={!!proposalToReview}
            setProposalReviewModalOpen={() => {
              if (searchParams.get('proposalId')) {
                setProposalFilter({
                  ...proposalFilter,
                  referenceNumbers: undefined,
                });
              }

              setSearchParams((searchParams) => {
                searchParams.delete('reviewModal');
                searchParams.delete('proposalId');

                return searchParams;
              });

              refreshTableData();
            }}
          >
            <ProposalReviewContent
              proposalPk={proposalToReview?.primaryKey as number}
              tabNames={userOfficerProposalReviewTabs}
            />
          </ProposalReviewModal>
          <TechniqueProposalFilterBar
            calls={{ data: calls, isLoading: loadingCalls }}
            instruments={{
              data: techniqueInstruments,
              isLoading: loadingInstruments,
            }}
            techniques={{
              data: relevantTechniques,
              isLoading: loadingTechniques,
            }}
            proposalStatuses={{
              data: techPropStatuses,
              isLoading: loadingProposalStatuses,
            }}
            handleFilterChange={handleFilterChange}
            filter={proposalFilter}
          />

          {isRejectionCommentModalOpen && (
            <div>
              <StyledDialog
                aria-labelledby="simple-modal-title"
                aria-describedby="simple-modal-description"
                open={isRejectionCommentModalOpen}
                onClose={() => {
                  setRejectionCommentModalOpen(false);
                  setUnsuccessfullPK(-1);
                  setUnsuccessfullWorkflowID(-1);
                }}
                maxWidth="md"
                fullWidth
                title="Add Proposal Rejection Comment"
              >
                <StyledPaper margin={[0]}>
                  <>
                    <Typography
                      variant="h6"
                      component="h2"
                      sx={(theme) => ({
                        marginTop: theme.spacing(2),
                      })}
                      gutterBottom
                    >
                      Proposal Rejection Comment
                      <IconButton>
                        <Info />
                      </IconButton>
                    </Typography>
                    <Formik
                      initialValues={{ comment: '' }}
                      onSubmit={async (values): Promise<void> => {
                        handleStatusChange(
                          'UNSUCCESSFUL',
                          unsuccessfullWorkflowID,
                          unsuccessfullPK,
                          values.comment
                        );
                      }}
                    >
                      {({ isSubmitting, setFieldValue }) => (
                        <Form>
                          <PromptIfDirty />
                          <Grid container spacing={2}>
                            <Grid size={12}>
                              <Editor
                                initialValue={''}
                                id={`${unsuccessfullPK}-rejection-comment`}
                                init={{
                                  skin: false,
                                  content_css: false,
                                  plugins: [
                                    'link',
                                    'preview',
                                    'code',
                                    'charmap',
                                    'wordcount',
                                  ],
                                  toolbar: 'bold italic',
                                  branding: false,
                                }}
                                onEditorChange={(content) => {
                                  setFieldValue('comment', content);
                                }}
                                disabled={isSubmitting}
                              />
                            </Grid>
                            <Grid size={12}>
                              <StyledButtonContainer>
                                <Button
                                  type="submit"
                                  sx={(theme) => ({
                                    margin: theme.spacing(3, 2, 2),
                                  })}
                                  data-cy="submit-proposal-rejection-comment"
                                >
                                  {'Add Comment'}
                                </Button>

                                <Button
                                  type="button"
                                  onClick={() =>
                                    handleStatusChange(
                                      'UNSUCCESSFUL',
                                      unsuccessfullWorkflowID,
                                      unsuccessfullPK,
                                      ''
                                    )
                                  }
                                  sx={(theme) => ({
                                    margin: theme.spacing(3, 2, 2),
                                  })}
                                  data-cy="submit-no-proposal-rejection-comment"
                                >
                                  {'Do not add comment'}
                                </Button>
                              </StyledButtonContainer>
                            </Grid>
                          </Grid>
                        </Form>
                      )}
                    </Formik>
                  </>
                </StyledPaper>
              </StyledDialog>
            </div>
          )}

          <MaterialTableCore<ProposalViewData>
            tableRef={tableRef}
            icons={tableIcons}
            title={t('Technique Proposals')}
            columns={columns}
            data={fetchRemoteProposalsData}
            options={{
              search: true,
              searchText: search || undefined,
              selection: true,
              headerSelectionProps: {
                slotProps: { input: { 'aria-label': 'Select All Rows' } },
              },
              debounceInterval: 600,
              columnsButton: true,
              selectionProps: (rowdata: ProposalViewData) => ({
                slotProps: {
                  input: {
                    'aria-label': `${rowdata.title}-select`,
                  },
                },
              }),
              pageSize: pageSize ? +pageSize : 5,
              initialPage: page ? +page : 0,
            }}
            actions={[
              {
                icon: ExportIcon,
                tooltip: 'Export proposals in excel',
                onClick: (): void => {
                  downloadXLSXProposal(
                    searchParams
                      .getAll('selection')
                      .filter((item): item is string => !!item)
                      .map((item) => +item),
                    'title',
                    true
                  );
                },
                position: 'toolbarOnSelect',
              },
              {
                tooltip: 'Select all proposals',
                icon: DoneAllIcon,
                hidden: false,
                iconProps: {
                  hidden: allPrefetchedProposalsSelected,
                  defaultValue: totalCount,
                  className: allProposalSelectionLoading ? 'loading' : '',
                },
                onClick: async () => {
                  setAllProposalSelectionLoading(true);
                  if (allPrefetchedProposalsSelected) {
                    setSearchParams((searchParams) => {
                      searchParams.delete('selection');

                      return searchParams;
                    });
                    refreshTableData();
                  } else {
                    const selectedProposalsData =
                      await fetchProposalCoreBasicData();

                    if (!selectedProposalsData) {
                      return;
                    }

                    // NOTE: Adding the missing data in the tableData state variable because some proposal group actions use additional data than primaryKey.
                    const newTableData = selectedProposalsData.proposals?.map(
                      (sp) => {
                        const foundProposalData = tableData.find(
                          (td) => td.primaryKey === sp.primaryKey
                        );

                        if (foundProposalData) {
                          return foundProposalData;
                        } else {
                          return sp as ProposalViewData;
                        }
                      }
                    );

                    if (newTableData) {
                      setTableData(newTableData);
                    }

                    setSearchParams((searchParams) => {
                      searchParams.delete('selection');
                      selectedProposalsData.proposals?.forEach((proposal) => {
                        searchParams.append(
                          'selection',
                          proposal.primaryKey.toString()
                        );
                      });

                      return searchParams;
                    });
                    refreshTableData();
                  }

                  setAllProposalSelectionLoading(false);
                },
                position: 'toolbar',
              },
            ]}
            onSelectionChange={(selectedItems) => {
              setSearchParams((searchParam) => {
                searchParam.delete('selection');
                selectedItems.map((selectedItem) =>
                  searchParam.append(
                    'selection',
                    selectedItem.primaryKey.toString()
                  )
                );

                return searchParam;
              });
            }}
            onOrderCollectionChange={handleSortOrderChange}
            onSearchChange={handleSearchChange}
            onPageChange={(page, pageSize) => {
              searchParams.set('page', page.toString());
              searchParams.set('pageSize', pageSize.toString());
            }}
            detailPanel={[
              {
                tooltip: 'Show comment',
                render: techPropPanelDetails,
              },
            ]}
            localization={{
              toolbar: {
                nRowsSelected: `${selection.length} row(s) selected`,
              },
            }}
          />
        </StyledPaper>
      </StyledContainer>
    </>
  );
};

export default withConfirm(TechniqueProposalTable);
