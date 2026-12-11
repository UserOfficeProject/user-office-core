import {
  Action,
  Column,
  MTableToolbar,
  OrderByCollection,
} from '@material-table/core';
import DoneAll from '@mui/icons-material/DoneAll';
import Edit from '@mui/icons-material/Edit';
import GetAppIcon from '@mui/icons-material/GetApp';
import ReduceCapacityIcon from '@mui/icons-material/ReduceCapacity';
import Visibility from '@mui/icons-material/Visibility';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import { proposalTechnicalReviewValidationSchema } from '@user-office-software/duo-validation';
import { TFunction } from 'i18next';
import React, { useContext, useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';

import MaterialTable from 'components/common/DenseMaterialTable';
import { parseInstrumentQuery } from 'components/common/proposalFilters/InstrumentFilter';
import { parseStatusQuery } from 'components/common/proposalFilters/StatusFilter';
import ProposalReviewContent, {
  PROPOSAL_MODAL_TAB_NAMES,
} from 'components/review/ProposalReviewContent';
import ProposalReviewModal from 'components/review/ProposalReviewModal';
import ReviewerFilterComponent, {
  reviewFilter,
} from 'components/review/ReviewerFilter';
import TechnicalBulkReassignModal, {
  ReviewData,
} from 'components/review/TechnicalBulkReassignModal';
import { FeatureContext } from 'context/FeatureContextProvider';
import { SettingsContext } from 'context/SettingsContextProvider';
import { UserContext } from 'context/UserContextProvider';
import {
  FeatureId,
  Proposal,
  ProposalsFilter,
  ReviewerFilter,
  SubmitTechnicalReviewInput,
  SettingsId,
  UserRole,
  ProposalViewTechnicalReviewAssignee,
  WorkflowType,
  PaginationSortDirection,
} from 'generated/sdk';
import { useFormattedDateTime } from 'hooks/admin/useFormattedDateTime';
import { useInstrumentScientistCallsData } from 'hooks/call/useInstrumentScientistCallsData';
import { useCheckAccess } from 'hooks/common/useCheckAccess';
import { useLocalStorage } from 'hooks/common/useLocalStorage';
import { useInstrumentsMinimalData } from 'hooks/instrument/useInstrumentsMinimalData';
import { useDownloadPDFProposal } from 'hooks/proposal/useDownloadPDFProposal';
import { useDownloadProposalAttachment } from 'hooks/proposal/useDownloadProposalAttachment';
import {
  ProposalViewData,
  useProposalsCoreData,
} from 'hooks/proposal/useProposalsCoreData';
import { useStatusesData } from 'hooks/settings/useStatusesData';
import {
  addColumns,
  fromArrayToCommaSeparated,
  removeColumns,
  setSortDirectionOnSortField,
} from 'utils/helperFunctions';
import { tableIcons } from 'utils/materialIcons';
import useDataApiWithFeedback from 'utils/useDataApiWithFeedback';
import { getFullUserName, getPreferredNameWithLastname } from 'utils/user';
import withConfirm, { WithConfirmType } from 'utils/withConfirm';

import ProposalAttachmentDownload from './ProposalAttachmentDownload';
import ProposalFilterBar, {
  questionaryFilterFromUrlQuery,
} from './ProposalFilterBar';
import TableActionsDropdownMenu, {
  DownloadMenuOption,
  PdfDownloadMenuOption,
} from './TableActionsDropdownMenu';

type QueryParameters = {
  query: {
    first: number;
    offset?: number;
    refetch: boolean;
  };
  searchText?: string | undefined;
};

const currentPage = 0;

const getFilterReviewer = (selected: string | ReviewerFilter) =>
  selected === ReviewerFilter.ME ? ReviewerFilter.ME : ReviewerFilter.ALL;

let columns: Column<ProposalViewData>[] = [
  {
    title: 'Actions',
    cellStyle: { padding: 0, minWidth: 120 },
    sorting: false,
    removable: false,
    field: 'rowActionButtons',
  },
  {
    title: 'Proposal ID',
    field: 'proposalId',
  },
  {
    title: 'Title',
    field: 'title',
    ...{ width: 'auto' },
  },
  {
    title: 'Submitted date',
    field: 'submittedDate',
  },
  {
    title: 'Principal Investigator',
    field: 'principalInvestigator',
    emptyValue: '-',
    render: (proposalView) =>
      proposalView.principalInvestigator
        ? getPreferredNameWithLastname(proposalView.principalInvestigator)
        : '',
  },
  {
    title: 'PI Email',
    field: 'principalInvestigator.email',
    emptyValue: '-',
  },
  {
    title: 'Submitted',
    field: 'submitted',
    lookup: { true: 'Yes', false: 'No' },
  },
  { title: 'Status', field: 'statusName' },
  {
    title: 'Call',
    field: 'callShortCode',
    emptyValue: '-',
    hidden: true,
  },
];

const technicalReviewColumns: Column<ProposalViewData>[] = [
  {
    title: 'Technical status',
    field: 'technicalStatuses',
    render: (rowData: ProposalViewData) =>
      fromArrayToCommaSeparated(
        rowData.technicalReviews?.map((tr) => tr.status)
      ),
  },
  {
    title: 'Technical time allocation',
    field: 'technicalTimeAllocations',
    render: (rowData: ProposalViewData) =>
      `${fromArrayToCommaSeparated(
        rowData.technicalReviews?.map((tr) => tr.timeAllocation)
      )} (${rowData.allocationTimeUnit}s)`,
  },
  {
    title: 'Assigned technical reviewer',
    field: 'technicalReviewAssigneeNames',
    render: (rowData: ProposalViewData) =>
      fromArrayToCommaSeparated(
        rowData.technicalReviews?.map((tr) =>
          getFullUserName(tr.technicalReviewAssignee)
        )
      ),
  },
];

const instrumentManagementColumns = (
  t: TFunction<'translation', undefined>
) => [
  {
    title: t('instrument'),
    field: 'instrumentNames',
    render: (rowData: ProposalViewData) =>
      fromArrayToCommaSeparated(rowData.instruments?.map((i) => i.name)),
  },
];

const fapReviewColumns = (t: TFunction<'translation', undefined>) => [
  { title: 'Final status', field: 'finalStatus', emptyValue: '-' },
  { title: t('FAP'), field: 'fapCode', emptyValue: '-', hidden: true },
];

const PREFETCH_SIZE = 200;
const SELECT_ALL_ACTION_TOOLTIP = 'Select all prefetched proposals';
/**
 * NOTE: This toolbar "select all" option works only with all prefetched proposals. Currently that value is set to "PREFETCH_SIZE=200"
 * For example if we change the PREFETCH_SIZE to 100, that would mean that it can select up to 100 prefetched proposals at once.
 * For now this works but if we want to support option where we really select all proposals in the database this needs to be refactored a bit.
 */
const ToolbarWithSelectAllPrefetched = (props: {
  actions: Action<ProposalViewData>[];
  selectedCount: number;
  dataManager: { data: ProposalViewData[] };
}) => {
  const selectAllAction = props.actions.find(
    (action) => action.hidden && action.tooltip === SELECT_ALL_ACTION_TOOLTIP
  );
  const tableHasData = !!props.dataManager.data.length;
  const allItemsSelectedOnThePage =
    props.selectedCount === props.dataManager.data.length;

  return (
    <div data-cy="select-all-toolbar">
      <MTableToolbar {...props} />
      {tableHasData && !!selectAllAction && allItemsSelectedOnThePage && (
        <Box
          data-cy="select-all-proposals"
          sx={{
            textAlign: 'center',
            padding: 1,
            bgcolor: (theme) => theme.palette.background.default,
          }}
        >
          {selectAllAction.iconProps?.hidden ? (
            <>
              All proposals are selected.
              <Button
                variant="text"
                onClick={() =>
                  selectAllAction.onClick(null, props.dataManager.data)
                }
                data-cy="clear-all-selection"
              >
                Clear selection
              </Button>
            </>
          ) : (
            <>
              All {props.selectedCount} proposals on this page are selected.
              <Button
                variant="text"
                onClick={() =>
                  selectAllAction.onClick(null, props.dataManager.data)
                }
                data-cy="select-all-prefetched-proposals"
              >
                Select all {selectAllAction.iconProps?.defaultValue} proposals
              </Button>
            </>
          )}
        </Box>
      )}
    </div>
  );
};
const ProposalTableInstrumentScientist = ({
  confirm,
}: {
  confirm: WithConfirmType;
}) => {
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [selectedProposals, setSelectedProposals] = useState<
    ProposalViewData[]
  >([]);
  const { user } = useContext(UserContext);
  const featureContext = useContext(FeatureContext);
  const { api } = useDataApiWithFeedback();
  const { settingsMap } = useContext(SettingsContext);
  const { toFormattedDateTime } = useFormattedDateTime({
    shouldUseTimeZone: true,
    settingsFormatToUse: SettingsId.DATE_FORMAT,
  });
  const [actionsMenuAnchorElement, setActionsMenuAnchorElement] =
    useState<null | HTMLElement>(null);
  const [openDownloadAttachment, setOpenDownloadAttachment] = useState(false);
  const { t } = useTranslation();
  const isInstrumentScientist = useCheckAccess([UserRole.INSTRUMENT_SCIENTIST]);
  const isInternalReviewer = useCheckAccess([UserRole.INTERNAL_REVIEWER]);
  const statusFilter = isInstrumentScientist
    ? settingsMap.get(SettingsId.DEFAULT_INST_SCI_STATUS_FILTER)
        ?.settingsValue || 'FEASIBILITY_REVIEW'
    : 'ALL';
  const reviewFilterValue = isInstrumentScientist
    ? settingsMap.get(SettingsId.DEFAULT_INST_SCI_REVIEWER_FILTER)
        ?.settingsValue || 'ME'
    : 'ALL';
  let reviewerFilter = reviewFilter[reviewFilterValue];
  if (!reviewerFilter) {
    reviewerFilter = isInstrumentScientist
      ? ReviewerFilter.ME
      : ReviewerFilter.ALL;
  }

  const [searchParams, setSearchParams] = useSearchParams({
    status: statusFilter.toString(),
    reviewer: reviewerFilter,
  });
  const callId = searchParams.get('call');
  const instrumentId = searchParams.get('instrument');
  const proposalStatusId = searchParams.get('status');
  const questionId = searchParams.get('questionId');
  const proposalId = searchParams.get('proposalId');
  const compareOperator = searchParams.get('compareOperator');
  const value = searchParams.get('value');
  const dataType = searchParams.get('dataType');
  const reviewer = searchParams.get('reviewer');
  const search = searchParams.get('search');
  const selectionKey = JSON.stringify(searchParams.getAll('selection'));
  const selection: string[] = useMemo(
    () => JSON.parse(selectionKey),
    [selectionKey]
  );
  const sortField = searchParams.get('sortField');
  const sortDirection = searchParams.get('sortDirection');
  const reviewModal = searchParams.get('reviewModal');

  // NOTE: proposalStatusId has default value 2 because for Instrument Scientist default view should be all proposals in FEASIBILITY_REVIEW status
  const [proposalFilter, setProposalFilter] = useState<ProposalsFilter>({
    callId: callId ? +callId : undefined,
    instrumentFilter: {
      instrumentIds: parseInstrumentQuery(instrumentId),
      showAllProposals: !instrumentId,
      showMultiInstrumentProposals: instrumentId === 'multi',
    },
    proposalStatusId: parseStatusQuery(proposalStatusId),
    referenceNumbers: proposalId ? [proposalId] : undefined,
    excludeProposalStatusIds: ['SCHEDULING'],
    questionFilter: questionaryFilterFromUrlQuery({
      compareOperator,
      dataType,
      questionId,
      value,
    }),
    reviewer: getFilterReviewer(reviewer ?? ReviewerFilter.ALL),
  });
  const [queryParameters, setQueryParameters] = useState<QueryParameters>({
    query: {
      first: PREFETCH_SIZE,
      offset: 0,
      refetch: false,
    },
    searchText: search ?? undefined,
  });
  const { instruments, loadingInstruments } = useInstrumentsMinimalData();
  const { calls, loadingCalls } = useInstrumentScientistCallsData(user.id);
  const {
    statuses: proposalStatuses,
    loadingStatuses: loadingProposalStatuses,
  } = useStatusesData(WorkflowType.PROPOSAL);

  const { loading, proposalsData, totalCount, setProposalsData } =
    useProposalsCoreData(
      {
        proposalStatusId: proposalFilter.proposalStatusId,
        excludeProposalStatusIds: proposalFilter.excludeProposalStatusIds,
        instrumentFilter: proposalFilter.instrumentFilter,
        callId: proposalFilter.callId,
        questionFilter: proposalFilter.questionFilter,
        reviewer: proposalFilter.reviewer,
        referenceNumbers: proposalFilter.referenceNumbers,
        text: queryParameters.searchText,
      },
      queryParameters.query
    );

  const [tableData, setTableData] = useState<ProposalViewData[]>([]);
  const [bulkReassignData, setBulkReassignData] = useState<ReviewData[]>([]);
  const [preselectedProposalsData, setPreselectedProposalsData] = useState<
    ProposalViewData[]
  >([]);

  useEffect(() => {
    setPreselectedProposalsData(proposalsData);
  }, [proposalsData, queryParameters]);

  useEffect(() => {
    let isMounted = true;
    if (isMounted) {
      setTableData(
        preselectedProposalsData.slice(
          (currentPage * rowsPerPage) % PREFETCH_SIZE,
          totalCount
        )
      );
    }

    return () => {
      isMounted = false;
    };
  }, [rowsPerPage, preselectedProposalsData, queryParameters, totalCount]);

  useEffect(() => {
    if (selection && selection.length > 0) {
      const selectionSet = new Set(selection);
      const selected: ProposalViewData[] = [];
      setPreselectedProposalsData(
        proposalsData.map((proposal) => {
          if (selectionSet.has(proposal.primaryKey.toString())) {
            selected.push(proposal);
          }

          return {
            ...proposal,
            tableData: {
              checked: selectionSet.has(proposal.primaryKey.toString()),
            },
          };
        })
      );
      setSelectedProposals(selected);
    } else {
      setPreselectedProposalsData(
        proposalsData.map((proposal) => ({
          ...proposal,
          tableData: { checked: false },
        }))
      );
      setSelectedProposals([]);
    }
  }, [proposalsData, selection]);

  const downloadPDFProposal = useDownloadPDFProposal();
  const downloadProposalAttachment = useDownloadProposalAttachment();
  const [localStorageValue, setLocalStorageValue] = useLocalStorage<
    Column<ProposalViewData>[] | null
  >('proposalColumnsInstrumentScientist', null);

  const isTechnicalReviewEnabled = featureContext.featuresMap.get(
    FeatureId.TECHNICAL_REVIEW
  )?.isEnabled;

  const isInstrumentManagementEnabled = featureContext.featuresMap.get(
    FeatureId.INSTRUMENT_MANAGEMENT
  )?.isEnabled;

  const isFapEnabled = featureContext.featuresMap.get(
    FeatureId.FAP_REVIEW
  )?.isEnabled;

  const instrumentScientistProposalReviewTabs = [
    PROPOSAL_MODAL_TAB_NAMES.PROPOSAL_INFORMATION,
    ...(isTechnicalReviewEnabled
      ? [PROPOSAL_MODAL_TAB_NAMES.TECHNICAL_REVIEW]
      : []),
    ...(isFapEnabled && isInstrumentScientist
      ? [PROPOSAL_MODAL_TAB_NAMES.ADMIN]
      : []),
  ];

  /**
   * NOTE: Custom action buttons are here because when we have them inside actions on the material-table
   * and selection flag is true they are not working properly.
   */
  const RowActionButtons = (rowData: ProposalViewData) => {
    const iconButtonStyle = { padding: '7px' };
    const isCurrentUserTechnicalReviewAssignee =
      isInstrumentScientist &&
      rowData.technicalReviews
        ?.map((tr) => tr.technicalReviewAssignee?.id)
        .includes(user.id);

    const isMultipleTechReviewsEnabled =
      isInstrumentScientist &&
      rowData.instruments?.some((i) => i.multipleTechReviewsEnabled);

    const showView =
      rowData.technicalReviews?.every((tr) => tr.submitted) ||
      (isCurrentUserTechnicalReviewAssignee === false &&
        !isInternalReviewer &&
        !isMultipleTechReviewsEnabled);

    return (
      <>
        <Tooltip
          title={
            showView
              ? 'View proposal and technical review'
              : 'Edit technical review'
          }
        >
          <IconButton
            onClick={() => {
              setSearchParams((searchParam) => {
                searchParam.set('reviewModal', rowData.primaryKey.toString());
                searchParam.set(
                  'modalTab',
                  showView
                    ? instrumentScientistProposalReviewTabs
                        .indexOf(PROPOSAL_MODAL_TAB_NAMES.PROPOSAL_INFORMATION)
                        .toString()
                    : instrumentScientistProposalReviewTabs
                        .indexOf(PROPOSAL_MODAL_TAB_NAMES.TECHNICAL_REVIEW)
                        .toString()
                );

                return searchParam;
              });
            }}
            style={iconButtonStyle}
          >
            {showView ? (
              <Visibility data-cy="view-proposal-and-technical-review" />
            ) : (
              <Edit data-cy="edit-technical-review" />
            )}
          </IconButton>
        </Tooltip>
      </>
    );
  };

  // Bulk submit proposal reviews.
  const submitTechnicalReviews = async (
    selectedProposals: ProposalViewData[]
  ) => {
    if (selectedProposals?.length) {
      const shouldAddPluralLetter = selectedProposals.length > 1 ? 's' : '';
      const submittedTechnicalReviewsInput: SubmitTechnicalReviewInput[] = [];
      selectedProposals.forEach((proposal) => {
        if (proposal.instruments) {
          proposal.instruments.forEach((i) => {
            if (i.id) {
              submittedTechnicalReviewsInput.push({
                proposalPk: proposal.primaryKey,
                reviewerId: user.id,
                submitted: true,
                instrumentId: i.id,
              });
            }
          });
        }
      });

      await api({
        toastSuccessMessage: `Proposal${shouldAddPluralLetter} technical review submitted successfully!`,
      }).submitTechnicalReviews({
        technicalReviews: submittedTechnicalReviewsInput,
      });

      const newProposalsData = proposalsData.map((proposalData) => ({
        ...proposalData,
        technicalReviews:
          proposalData.technicalReviews?.map((tr) => ({
            ...tr,
            submitted: selectedProposals.find(
              (selectedProposal) =>
                selectedProposal.primaryKey === proposalData.primaryKey
            )
              ? true
              : tr.submitted,
          })) || [],
      }));
      setProposalsData(newProposalsData);
    }
  };

  const handleSearchChange = (searchText: string) => {
    setQueryParameters({
      ...queryParameters,
      searchText: searchText ? searchText : undefined,
    });

    setSearchParams((searchParam) => {
      searchParam.delete('search');

      if (searchText) searchParam.set('search', searchText);

      return searchParam;
    });
  };

  const handleColumnHiddenChange = (columnChange: Column<ProposalViewData>) => {
    const proposalColumns = columns.map(
      (proposalColumn: Column<ProposalViewData>) => ({
        hidden:
          proposalColumn.title === columnChange.title
            ? columnChange.hidden
            : proposalColumn.hidden,
        title: proposalColumn.title,
      })
    );

    setLocalStorageValue(proposalColumns);
  };

  const handleColumnSelectionChange = (selectedItems: ProposalViewData[]) => {
    setSearchParams((searchParam) => {
      searchParam.delete('selection');
      selectedItems.map((selectedItem) =>
        searchParam.append('selection', selectedItem.primaryKey.toString())
      );

      return searchParam;
    });
  };

  const handleColumnSortOrderChange = (
    orderByCollection: OrderByCollection[]
  ) => {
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

  const handleDownloadActionClick = (
    event: React.MouseEvent<HTMLButtonElement>
  ) => {
    setActionsMenuAnchorElement(event.currentTarget);
  };

  const handleClose = (selectedOption: string) => {
    if (selectedOption === PdfDownloadMenuOption.PDF) {
      downloadPDFProposal(
        selectedProposals?.map((proposal) => proposal.primaryKey),
        selectedProposals?.[0].title || ''
      );
    } else if (selectedOption === PdfDownloadMenuOption.ZIP) {
      downloadPDFProposal(
        selectedProposals?.map((proposal) => proposal.primaryKey),
        selectedProposals?.[0].title || '',
        'zip'
      );
    } else if (selectedOption === DownloadMenuOption.ATTACHMENT) {
      setOpenDownloadAttachment(true);
    }
    setActionsMenuAnchorElement(null);
  };

  const handleBulkTechnicalReviewsSubmit = async () => {
    const invalid = [];
    // Proposals with at least one submitted technical review (cannot be re-submitted)
    const technicalReviewAlreadySubmitted = selectedProposals.filter(
      (proposal) =>
        proposal.technicalReviews?.some(
          (technicalReview) => technicalReview.submitted
        )
    );
    // Proposals where the current user is not the assignee for any unsubmitted technical review (cannot be submitted)
    const notAPrimaryReviewerOfProposal = selectedProposals.filter((proposal) =>
      proposal.technicalReviews?.some(
        (technicalReview) =>
          technicalReview.technicalReviewAssignee?.id !== user.id &&
          !technicalReview.submitted
      )
    );

    if (
      technicalReviewAlreadySubmitted.length == 0 &&
      notAPrimaryReviewerOfProposal.length == 0
    ) {
      for await (const proposal of selectedProposals) {
        const { technicalReviews } = proposal;
        if (technicalReviews?.length) {
          const isValidSchema = (
            await Promise.all(
              technicalReviews.map(
                async (tr) =>
                  await proposalTechnicalReviewValidationSchema.isValid({
                    status: tr.status,
                    timeAllocation: tr.timeAllocation,
                  })
              )
            )
          ).every(Boolean);

          if (!isValidSchema) {
            invalid.push(proposal);
          }
        }
      }
    }

    confirm(
      async () => {
        await submitTechnicalReviews(selectedProposals);
      },
      {
        title: 'Submit technical reviews',
        description:
          'No further changes to technical reviews are possible after submission. Are you sure you want to submit the selected proposals technical reviews?',
        alertText:
          technicalReviewAlreadySubmitted.length > 0
            ? `These proposals ${technicalReviewAlreadySubmitted.map((proposal) => proposal.proposalId).join(',')} are already submitted`
            : notAPrimaryReviewerOfProposal.length > 0
              ? `You are attempting to submit reviews for proposals where you are not the assigned technical reviewer. Please contact the designated reviewer to submit the proposals with ID : ${notAPrimaryReviewerOfProposal.map((proposal) => proposal.proposalId).join(',')}`
              : invalid.length > 0
                ? `Some of the selected proposals are missing some required input. Please correct the status and time allocation for the proposal(s) with ID: ${invalid
                    .map((proposal) => proposal.proposalId)
                    .join(', ')}`
                : '',
      }
    )();
  };

  const handleBulkTechnicalReviewsReassign = () => {
    const currentUserAssignedSelectTechReviews: ReviewData[] = [];

    for (const proposal of selectedProposals) {
      const { technicalReviews } = proposal;
      if (technicalReviews?.length) {
        for (const techReview of technicalReviews) {
          const instrument = proposal.instruments?.find(
            (inst) => inst.id === techReview.instrumentId
          );

          if (
            instrument &&
            (techReview.technicalReviewAssignee?.id === user.id ||
              instrument?.managerUserId === user.id)
          ) {
            currentUserAssignedSelectTechReviews.push({
              review: techReview,
              instrument: instrument,
              proposal: {
                proposalPk: proposal.primaryKey,
                proposalId: proposal.proposalId,
                title: proposal.title,
              },
            });
          }
        }
      }
    }
    setBulkReassignData(currentUserAssignedSelectTechReviews);
  };

  // NOTE: We are remapping only the hidden field because functions like `render` can not be stringified.
  columns = columns.map((column) =>
    column.field === 'submittedDate'
      ? {
          ...column,
          render: (rowData: ProposalViewData) =>
            rowData.submittedDate
              ? toFormattedDateTime(rowData.submittedDate)
              : '',
        }
      : column
  );

  if (localStorageValue) {
    columns = columns.map((column) => ({
      ...column,
      hidden: localStorageValue.find(
        (localStorageValueItem) => localStorageValueItem.title === column.title
      )?.hidden,
    }));
  }

  if (isTechnicalReviewEnabled) {
    addColumns(columns, technicalReviewColumns);
  } else {
    removeColumns(columns, technicalReviewColumns);
  }

  if (isInstrumentManagementEnabled) {
    addColumns(columns, instrumentManagementColumns(t));
  } else {
    removeColumns(columns, instrumentManagementColumns(t));
  }

  if (isFapEnabled) {
    addColumns(columns, fapReviewColumns(t));
  } else {
    removeColumns(columns, fapReviewColumns(t));
  }
  columns = setSortDirectionOnSortField(
    columns,
    sortField,
    sortDirection == PaginationSortDirection.ASC
      ? PaginationSortDirection.ASC
      : sortDirection == PaginationSortDirection.DESC
        ? PaginationSortDirection.DESC
        : undefined
  );

  const GetAppIconComponent = () => <GetAppIcon data-cy="download-proposals" />;
  const DoneAllIcon = () => <DoneAll data-cy="submit-proposal-reviews" />;
  const ReduceCapacityIconComponent = () => (
    <ReduceCapacityIcon data-cy="bulk-reassign-reviews" />
  );

  const proposalToReview = preselectedProposalsData.find(
    (proposal) =>
      (reviewModal && proposal.primaryKey === +reviewModal) ||
      proposal.proposalId === proposalId
  );

  /** NOTE:
   * Including the id property for https://material-table-core.com/docs/breaking-changes#id
   * Including the action buttons as property to avoid the console warning(https://github.com/material-table-core/core/issues/286)
   */
  const proposalDataWithIdAndRowActions = tableData.map((proposal) =>
    Object.assign(proposal, {
      id: proposal.primaryKey,
      rowActionButtons: RowActionButtons(proposal),
    })
  );

  const shouldShowSelectAllAction =
    totalCount >= PREFETCH_SIZE ? SELECT_ALL_ACTION_TOOLTIP : undefined;

  const allPrefetchedProposalsSelected =
    preselectedProposalsData.length === (selection ? selection.length : 0);

  const tableActions: Action<ProposalViewData>[] = [
    {
      icon: GetAppIconComponent,
      tooltip: 'Download proposals',
      onClick: handleDownloadActionClick,
      position: 'toolbarOnSelect',
    },
    {
      tooltip: shouldShowSelectAllAction,
      icon: DoneAllIcon,
      hidden: true,
      iconProps: {
        hidden: allPrefetchedProposalsSelected,
        defaultValue: preselectedProposalsData.length,
      },
      onClick: () => {
        if (allPrefetchedProposalsSelected) {
          setSearchParams((searchParam) => {
            searchParam.delete('selection');

            return searchParam;
          });
        } else {
          setSearchParams((searchParam) => {
            searchParam.delete('selection');
            preselectedProposalsData.map((proposal) =>
              searchParam.append('selection', proposal.primaryKey.toString())
            );

            return searchParam;
          });
        }
      },
      position: 'toolbarOnSelect',
    },
  ];

  if (isInstrumentScientist) {
    tableActions.push({
      icon: DoneAllIcon,
      tooltip: 'Submit proposal reviews',
      onClick: handleBulkTechnicalReviewsSubmit,
      position: 'toolbarOnSelect',
    });
    tableActions.push({
      icon: ReduceCapacityIconComponent,
      tooltip: 'Reassign selected technical reviews',
      onClick: handleBulkTechnicalReviewsReassign,
      position: 'toolbarOnSelect',
    });
  }

  return (
    <>
      <ProposalReviewModal
        title={`View proposal: ${proposalToReview?.title} (${proposalToReview?.proposalId})`}
        proposalReviewModalOpen={!!proposalToReview}
        setProposalReviewModalOpen={(updatedProposal?: Proposal) => {
          setProposalsData(
            proposalsData.map((proposal) => {
              if (proposal.primaryKey === updatedProposal?.primaryKey) {
                return {
                  ...proposal,
                  technicalReviews: updatedProposal.technicalReviews.map(
                    (technicalReview) => {
                      const technicalReviewAssignee =
                        technicalReview.technicalReviewAssignee as ProposalViewTechnicalReviewAssignee;

                      return {
                        id: technicalReview.id,
                        status: technicalReview.status,
                        submitted: technicalReview.submitted,
                        timeAllocation: technicalReview.timeAllocation,
                        instrumentId: technicalReview.instrumentId,
                        technicalReviewAssignee: technicalReviewAssignee,
                      };
                    }
                  ),
                };
              } else {
                return proposal;
              }
            })
          );
          if (proposalId) {
            setProposalFilter({
              ...proposalFilter,
              referenceNumbers: undefined,
            });

            setSearchParams((searchParam) => {
              searchParam.delete('proposalId');

              return searchParam;
            });
          }

          setSearchParams((searchParam) => {
            searchParam.delete('reviewModal');
            searchParam.delete('modalTab');

            return searchParam;
          });
        }}
        reviewItemId={proposalToReview?.primaryKey}
      >
        <ProposalReviewContent
          proposalPk={proposalToReview?.primaryKey as number}
          tabNames={instrumentScientistProposalReviewTabs}
        />
      </ProposalReviewModal>
      <Dialog
        aria-labelledby="simple-modal-title"
        aria-describedby="simple-modal-description"
        open={openDownloadAttachment}
        onClose={(): void => setOpenDownloadAttachment(false)}
      >
        <DialogContent>
          <ProposalAttachmentDownload
            close={(): void => setOpenDownloadAttachment(false)}
            referenceNumbers={selectedProposals.map(
              (selectedProposal) => selectedProposal.proposalId
            )}
            downloadProposalAttachment={(
              proposalIds: number[],
              questionIds: string
            ) =>
              downloadProposalAttachment(proposalIds, {
                questionIds,
              })
            }
          />
        </DialogContent>
      </Dialog>
      <TableActionsDropdownMenu
        event={actionsMenuAnchorElement}
        handleClose={handleClose}
      />
      {!!bulkReassignData.length && (
        <TechnicalBulkReassignModal
          reviews={bulkReassignData}
          setReviews={(refetch, resetSelection) => {
            setBulkReassignData([]);
            refetch &&
              setQueryParameters({
                query: {
                  ...queryParameters.query,
                  refetch: !queryParameters.query.refetch,
                },
                searchText: queryParameters.searchText,
              });
            resetSelection &&
              setSearchParams((searchParam) => {
                searchParam.delete('selection');

                return searchParam;
              });
          }}
          instrumentIds={Array.from(
            new Set(bulkReassignData.map((rev) => rev.instrument.id))
          )}
          removeReview={(reviewId) =>
            setBulkReassignData(
              bulkReassignData.filter((rev) => rev.review.id !== reviewId)
            )
          }
        ></TechnicalBulkReassignModal>
      )}
      {isInstrumentScientist && (
        <Grid container spacing={2}>
          <Grid
            size={{
              sm: 2,
              xs: 12,
            }}
          >
            <ReviewerFilterComponent
              reviewer={reviewer ?? ReviewerFilter.ALL}
              onChange={(reviewer) =>
                setProposalFilter({ ...proposalFilter, reviewer })
              }
            />
          </Grid>
          <Grid
            size={{
              sm: 10,
              xs: 12,
            }}
          >
            <ProposalFilterBar
              calls={{ data: calls, isLoading: loadingCalls }}
              instruments={{ data: instruments, isLoading: loadingInstruments }}
              proposalStatuses={{
                data: proposalStatuses,
                isLoading: loadingProposalStatuses,
              }}
              setProposalFilter={setProposalFilter}
              filter={proposalFilter}
              hiddenStatuses={
                proposalFilter.excludeProposalStatusIds as string[]
              }
            />
          </Grid>
        </Grid>
      )}
      <MaterialTable
        icons={tableIcons}
        title={'Proposals'}
        components={{
          Toolbar: ToolbarWithSelectAllPrefetched,
        }}
        onPageChange={(page, pageSize) => {
          if ((page + 1) * pageSize >= queryParameters.query.first) {
            setQueryParameters({
              searchText: queryParameters.searchText,
              query: {
                ...queryParameters.query,
                first: queryParameters.query.first + PREFETCH_SIZE,
              },
            });
          }
        }}
        columns={columns}
        data={proposalDataWithIdAndRowActions}
        totalCount={totalCount}
        page={currentPage}
        localization={{
          toolbar: {
            nRowsSelected: `${selection ? selection.length : 0} row(s) selected`,
          },
        }}
        onRowsPerPageChange={(rowsPerPage) => setRowsPerPage(rowsPerPage)}
        isLoading={loading}
        options={{
          search: true,
          searchText: search || undefined,
          selection: true,
          headerSelectionProps: {
            slotProps: { input: { 'aria-label': 'Select All Rows' } },
          },
          debounceInterval: 600,
          columnsButton: true,
          selectionProps: (rowData: ProposalViewData) => ({
            slotProps: {
              input: {
                'aria-label': `${rowData.title}-select`,
              },
            },
          }),
          pageSize: 20,
        }}
        onSearchChange={handleSearchChange}
        onChangeColumnHidden={handleColumnHiddenChange}
        onSelectionChange={handleColumnSelectionChange}
        onOrderCollectionChange={handleColumnSortOrderChange}
        actions={tableActions}
      />
    </>
  );
};

export default withConfirm(ProposalTableInstrumentScientist);
