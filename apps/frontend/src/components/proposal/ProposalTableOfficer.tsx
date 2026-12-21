import {
  Action,
  Column,
  MTableToolbar,
  Query,
  QueryResult,
} from '@material-table/core';
import ApprovalIcon from '@mui/icons-material/Approval';
import Delete from '@mui/icons-material/Delete';
import DoneAllIcon from '@mui/icons-material/DoneAll';
import Email from '@mui/icons-material/Email';
import FileCopy from '@mui/icons-material/FileCopy';
import GetAppIcon from '@mui/icons-material/GetApp';
import GridOnIcon from '@mui/icons-material/GridOn';
import GroupWork from '@mui/icons-material/GroupWork';
import ReduceCapacityIcon from '@mui/icons-material/ReduceCapacity';
import Visibility from '@mui/icons-material/Visibility';
import Warning from '@mui/icons-material/Warning';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import {
  ResourceId,
  getTranslation,
} from '@user-office-software/duo-localisation';
import { TFunction } from 'i18next';
import { useSnackbar } from 'notistack';
import React, { useContext, useEffect, useRef, useState } from 'react';
import isEqual from 'react-fast-compare';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';

import i18n from 'i18n';

import CopyToClipboard from 'components/common/CopyToClipboard';
import MaterialTable from 'components/common/DenseMaterialTable';
import ListStatusIcon from 'components/common/icons/ListStatusIcon';
import ScienceIcon from 'components/common/icons/ScienceIcon';
import MaterialTableCore from 'components/common/MaterialTable';
import RoleBasedLink from 'components/common/RoleBasedLink';
import UOLoader from 'components/common/UOLoader';
import AssignProposalsToFaps from 'components/fap/Proposals/ProposalsView/AssignProposalsToFaps';
import AssignProposalsToInstruments from 'components/instrument/AssignProposalsToInstruments';
import ProposalReviewContent, {
  PROPOSAL_MODAL_TAB_NAMES,
} from 'components/review/ProposalReviewContent';
import ProposalReviewModal from 'components/review/ProposalReviewModal';
import TechnicalBulkReassignModal, {
  ReviewData,
} from 'components/review/TechnicalBulkReassignModal';
import { FeatureContext } from 'context/FeatureContextProvider';
import { UserContext } from 'context/UserContextProvider';
import {
  Call,
  FapInstrument,
  FapInstrumentInput,
  FeatureId,
  InstrumentMinimalFragment,
  PaginationSortDirection,
  ProposalReaderRoleConfig,
  ProposalViewInstrument,
  ProposalsFilter,
  SettingsId,
  WorkflowStatus,
  UserRole,
} from 'generated/sdk';
import { useFormattedDateTime } from 'hooks/admin/useFormattedDateTime';
import { useCheckAccess } from 'hooks/common/useCheckAccess';
import { useDataApi } from 'hooks/common/useDataApi';
import { useLocalStorage } from 'hooks/common/useLocalStorage';
import { useDownloadPDFProposal } from 'hooks/proposal/useDownloadPDFProposal';
import { useDownloadProposalAttachment } from 'hooks/proposal/useDownloadProposalAttachment';
import { useDownloadXLSXProposal } from 'hooks/proposal/useDownloadXLSXProposal';
import { ProposalViewData } from 'hooks/proposal/useProposalsCoreData';
import { fromArrayToCommaSeparatedLinks } from 'utils/fromArrayToCommaSeparatedLinks';
import {
  addColumns,
  fromArrayToCommaSeparated,
  getUniqueArray,
  removeColumns,
  setSortDirectionOnSortField,
} from 'utils/helperFunctions';
import { tableIcons } from 'utils/materialIcons';
import useDataApiWithFeedback from 'utils/useDataApiWithFeedback';
import { getFullUserName, getPreferredNameWithLastname } from 'utils/user';
import withConfirm, { WithConfirmType } from 'utils/withConfirm';

import CallSelectModalOnProposalsClone from './CallSelectModalOnProposalClone';
import ChangeProposalStatus from './ChangeProposalStatus';
import NotifyProposal from './NotifyProposal';
import { AdministrationFormData } from './ProposalAdmin';
import ProposalAttachmentDownload from './ProposalAttachmentDownload';
import TableActionsDropdownMenu, {
  DownloadMenuOption,
  PdfDownloadMenuOption,
} from './TableActionsDropdownMenu';

type ProposalTableOfficerProps = {
  proposalFilter: ProposalsFilter;
  setProposalFilter: (filter: ProposalsFilter) => void;
  confirm: WithConfirmType;
};

export type ProposalSelectionType = {
  title: string;
  proposalId: string;
  primaryKey: number;
  callId: number;
  instruments: ProposalViewInstrument[] | null;
  fapInstruments: FapInstrument[] | null;
  statusId: string;
};

let columns: Column<ProposalViewData>[] = [
  {
    title: 'Proposal ID',
    field: 'proposalId',
    render: (rawData) => (
      <CopyToClipboard
        text={rawData.proposalId}
        successMessage={`'${rawData.proposalId}' copied to clipboard`}
        position="right"
      >
        {rawData.proposalId || ''}
      </CopyToClipboard>
    ),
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
    sorting: false,
    emptyValue: '-',
    render: (proposalView) =>
      proposalView.principalInvestigator ? (
        <RoleBasedLink
          roleRoutes={{
            [UserRole.USER_OFFICER]: `/People/${proposalView.principalInvestigator.id}`,
          }}
        >
          {getPreferredNameWithLastname(proposalView.principalInvestigator)}
        </RoleBasedLink>
      ) : (
        ''
      ),
  },
  {
    title: 'PI Email',
    field: 'principalInvestigator.email',
    sorting: false,
    emptyValue: '-',
  },
  {
    title: 'Submitted',
    field: 'submitted',
    lookup: { true: 'Yes', false: 'No' },
  },
  {
    title: 'Status',
    field: 'statusName',
  },
  {
    title: 'Notified',
    field: 'notified',
    lookup: { true: 'Yes', false: 'No' },
  },
  {
    title: 'Call',
    field: 'callShortCode',
    // No per-call route exists, so officers link to the Calls list page.
    render: (rowData) =>
      rowData.callShortCode ? (
        <RoleBasedLink
          roleRoutes={{
            [UserRole.USER_OFFICER]: `/Calls?search=${encodeURIComponent(rowData.callShortCode)}`,
          }}
        >
          {rowData.callShortCode}
        </RoleBasedLink>
      ) : (
        ''
      ),
  },
];

const technicalReviewColumns = [
  {
    title: 'Technical status',
    field: 'technicalReviews.status',
    render: (rowData: ProposalViewData) =>
      fromArrayToCommaSeparated(
        rowData.technicalReviews?.map(
          (technicalReview) => technicalReview.status
        )
      ),
  },
  {
    title: 'Assigned technical reviewer',
    field: 'technicalReviewAssigneesFullName',
    render: (rowData: ProposalViewData) =>
      fromArrayToCommaSeparated(
        rowData.technicalReviews?.map((technicalReview) =>
          getFullUserName(technicalReview.technicalReviewAssignee)
        )
      ),
  },
  {
    title: 'Technical time allocation',
    field: 'technicalReviews.timeAllocation',
    render: (rowData: ProposalViewData) =>
      `${fromArrayToCommaSeparated(
        rowData.technicalReviews?.map(
          (technicalReview) => technicalReview.timeAllocation
        )
      )} (${rowData.allocationTimeUnit}s)`,
    hidden: true,
  },
];

const instrumentManagementColumns = (
  t: TFunction<'translation', undefined>
) => [
  {
    title: t('instrument'),
    field: 'instruments.name',
    // No per-instrument route exists, so officers link to the Instruments list page.

    render: (rowData: ProposalViewData) =>
      fromArrayToCommaSeparatedLinks(
        rowData.instruments?.map((instrument) => ({
          key: instrument.id,
          label: instrument.name,
          roleRoutes: {
            [UserRole.USER_OFFICER]: `/Instruments?search=${instrument.name}`,
          },
        }))
      ),

    customFilterAndSearch: () => true,
  },
];

const fapReviewColumns = (t: TFunction<'translation', undefined>) => [
  { title: 'Final status', field: 'finalStatus', emptyValue: '-' },
  {
    title: 'Final time allocation',
    field: 'instruments.managementTimeAllocation',
    render: (rowData: ProposalViewData) =>
      `${fromArrayToCommaSeparated(
        rowData.instruments?.map((i) => i.managementTimeAllocation)
      )} (${rowData.allocationTimeUnit}s)`,
    hidden: true,
  },
  {
    title: t('FAP'),
    field: 'faps.code',
    render: (rowData: ProposalViewData) =>
      fromArrayToCommaSeparatedLinks(
        rowData.faps?.map((fap) => ({
          key: fap.id,
          label: fap.code,
          roleRoutes: { [UserRole.USER_OFFICER]: `/FapPage/${fap.id}` },
        }))
      ),
  },
];
const SELECT_ALL_ACTION_TOOLTIP = 'Select all prefetched proposals';
const DEFAULT_PAGE_SIZE = 10;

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
  const isLoading = selectAllAction?.iconProps?.className?.includes('loading');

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
                disabled={isLoading}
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
                disabled={isLoading}
              >
                Select all {selectAllAction.iconProps?.defaultValue} proposals
              </Button>
            </>
          )}
          {isLoading && <UOLoader size={20} sx={{ verticalAlign: 'middle' }} />}
        </Box>
      )}
    </div>
  );
};

/**
 * NOTE: Custom action buttons are here because when we have them inside actions on the material-table
 * and selection flag is true they are not working properly.
 */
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

const getIsTechnicalReviewEnabled = (
  user: React.ContextType<typeof UserContext>,
  featureContext: React.ContextType<typeof FeatureContext>
) => {
  if (!featureContext.featuresMap.get(FeatureId.TECHNICAL_REVIEW)?.isEnabled) {
    return false;
  }

  if (user.currentRole === UserRole.USER_OFFICER) {
    return true;
  }

  if (user.currentRole === UserRole.PROPOSAL_READER) {
    const config = user.roles.find((role) => role.id === user.currentRoleId)!
      .config as ProposalReaderRoleConfig;

    if (config.hasTechnicalReviewAccess) {
      return true;
    }
  }

  return false;
};

const getIsFapEnabled = (
  user: React.ContextType<typeof UserContext>,
  featureContext: React.ContextType<typeof FeatureContext>
) => {
  if (!featureContext.featuresMap.get(FeatureId.FAP_REVIEW)?.isEnabled) {
    return false;
  }

  if (user.currentRole === UserRole.USER_OFFICER) {
    return true;
  }

  if (user.currentRole === UserRole.PROPOSAL_READER) {
    const config = user.roles.find((role) => role.id === user.currentRoleId)!
      .config as ProposalReaderRoleConfig;

    if (config.hasFapAccess) {
      return true;
    }
  }
};

const getIsAdminEnabled = (user: React.ContextType<typeof UserContext>) => {
  if (user.currentRole === UserRole.USER_OFFICER) {
    return true;
  }

  if (user.currentRole === UserRole.PROPOSAL_READER) {
    const config = user.roles.find((role) => role.id === user.currentRoleId)!
      .config as ProposalReaderRoleConfig;

    if (config.hasAdminAccess) {
      return true;
    }
  }

  return false;
};

const getIsLogsEnabled = (user: React.ContextType<typeof UserContext>) => {
  if (user.currentRole === UserRole.USER_OFFICER) {
    return true;
  }

  if (user.currentRole === UserRole.PROPOSAL_READER) {
    const config = user.roles.find((role) => role.id === user.currentRoleId)!
      .config as ProposalReaderRoleConfig;

    if (config.hasLogAccess) {
      return true;
    }
  }

  return false;
};

const ProposalTableOfficer = ({
  proposalFilter,
  setProposalFilter,
  confirm,
}: ProposalTableOfficerProps) => {
  const tableRef = React.useRef<MaterialTableCore<ProposalViewData>>(undefined);
  const [openAssignment, setOpenAssignment] = useState(false);
  const [openInstrumentAssignment, setOpenInstrumentAssignment] =
    useState(false);
  const [openChangeProposalStatus, setOpenChangeProposalStatus] =
    useState(false);
  const [openNotifiyProposal, setOpenNotifyProposal] = useState(false);
  const [tableData, setTableData] = useState<ProposalViewData[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [openCallSelection, setOpenCallSelection] = useState(false);
  const [actionsMenuAnchorElement, setActionsMenuAnchorElement] =
    useState<null | HTMLElement>(null);
  const [openDownloadAttachment, setOpenDownloadAttachment] = useState(false);
  const [allProposalSelectionLoading, setAllProposalSelectionLoading] =
    useState(false);
  const downloadPDFProposal = useDownloadPDFProposal();
  const downloadProposalAttachment = useDownloadProposalAttachment();
  const downloadXLSXProposal = useDownloadXLSXProposal();
  const { api } = useDataApiWithFeedback();
  const { t } = useTranslation();
  const { toFormattedDateTime } = useFormattedDateTime({
    shouldUseTimeZone: true,
    settingsFormatToUse: SettingsId.DATE_FORMAT,
  });
  const [localStorageValue, setLocalStorageValue] = useLocalStorage<
    Column<ProposalViewData>[] | null
  >('proposalColumnsOfficer', null);
  const userContext = useContext(UserContext);
  const featureContext = useContext(FeatureContext);
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [bulkReassignData, setBulkReassignData] = useState<ReviewData[]>([]);
  const isReadOnly = useCheckAccess([UserRole.PROPOSAL_READER]);

  const handleDownloadActionClick = (
    event: React.MouseEvent<HTMLButtonElement>
  ) => {
    setActionsMenuAnchorElement(event.currentTarget);
  };
  const refreshTableData = () => {
    tableRef.current?.onQueryChange({});
  };

  const GetAppIconComponent = () => <GetAppIcon data-cy="download-proposals" />;
  const DeleteIcon = () => <Delete />;
  const GroupWorkIcon = () => <GroupWork />;
  const EmailIcon = () => <Email />;
  const ScienceIconComponent = () => (
    <ScienceIcon data-cy="assign-remove-instrument" />
  );
  const ChangeProposalStatusIcon = () => (
    <ListStatusIcon data-cy="change-proposal-status" />
  );
  const ExportIcon = () => <GridOnIcon />;
  const ReduceCapacityIconComponent = () => (
    <ReduceCapacityIcon data-cy="bulk-reassign-reviews" />
  );

  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;

      return;
    }

    refreshTableData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(proposalFilter)]);

  const isTechnicalReviewEnabled = getIsTechnicalReviewEnabled(
    userContext,
    featureContext
  );
  const isFapEnabled = getIsFapEnabled(userContext, featureContext);
  const isAdminEnabled = getIsAdminEnabled(userContext);
  const isLogsEnabled = getIsLogsEnabled(userContext);

  const isInstrumentManagementEnabled = featureContext.featuresMap.get(
    FeatureId.INSTRUMENT_MANAGEMENT
  )?.isEnabled;

  if (!columns.find((column) => column.field === 'rowActionButtons')) {
    columns = [
      {
        title: 'Actions',
        cellStyle: { padding: 0 },
        sorting: false,
        removable: false,
        field: 'rowActionButtons',
        render: RowActionButtons,
      },
      ...columns,
    ];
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

  columns = columns.map((v: Column<ProposalViewData>) => {
    v.customSort = () => 0; // Disables client side sorting

    if (v.field === 'submittedDate') {
      return {
        ...v,
        render: (rowData: ProposalViewData) =>
          rowData.submittedDate
            ? toFormattedDateTime(rowData.submittedDate)
            : '',
      };
    }

    if (v.field === 'statusName' && !isReadOnly) {
      return {
        ...v,
        render: (rowData: ProposalViewData) => (
          <Link
            component="button"
            variant="body2"
            onClick={(e: React.MouseEvent) => {
              e.preventDefault();
              setSearchParams((searchParams) => {
                searchParams.delete('selection');
                searchParams.append('selection', rowData.primaryKey.toString());

                return searchParams;
              });
              setOpenChangeProposalStatus(true);
            }}
          >
            {rowData.statusName}
          </Link>
        ),
      };
    }

    return v;
  });

  // NOTE: We are remapping only the hidden field because functions like `render` can not be stringified.
  if (localStorageValue) {
    columns = columns.map((column) => ({
      ...column,
      hidden: localStorageValue?.find(
        (localStorageValueItem) => localStorageValueItem.title === column.title
      )?.hidden,
    }));
  }

  const getSelectedProposalPks = () =>
    searchParams
      .getAll('selection')
      .filter((proposalPk): proposalPk is string => proposalPk !== null)
      .map((proposalPk) => +proposalPk);

  const getSelectedProposalsData = () =>
    tableData.filter((item) =>
      searchParams.getAll('selection').includes(item.primaryKey.toString())
    );

  const runWithMultiSelectConfirm = (action: () => void) => {
    const selectedCount = getSelectedProposalPks().length;

    if (selectedCount > 1) {
      confirm(action, {
        title: 'Are you sure? Multiple proposals selected!',
        description: (
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <Warning color="warning" sx={{ marginRight: 1 }} />
            <span>
              <b>{selectedCount}</b> proposals are selected. This action will
              run on all of the selected proposals. Are you sure you want to
              proceed?
            </span>
          </Box>
        ),
        confirmationText: 'Yes, proceed',
        cancellationText: 'Cancel',
      })();
    } else {
      action();
    }
  };

  const handleClose = (selectedOption: string) => {
    const firstSelectedProposalTitle = getSelectedProposalsData()[0].title;
    if (selectedOption === PdfDownloadMenuOption.PDF) {
      downloadPDFProposal(getSelectedProposalPks(), firstSelectedProposalTitle);
    } else if (selectedOption === PdfDownloadMenuOption.ZIP) {
      downloadPDFProposal(
        getSelectedProposalPks(),
        firstSelectedProposalTitle,
        'zip'
      );
    } else if (selectedOption === DownloadMenuOption.ATTACHMENT) {
      setOpenDownloadAttachment(true);
    }
    setActionsMenuAnchorElement(null);
  };

  // TODO: Maybe it will be good to make notifyProposal and deleteProposal bulk functions where we can sent array of proposal ids.
  const emailProposals = (ignoreNotifiedFlag: boolean): void => {
    getSelectedProposalPks().forEach(async (proposalPk) => {
      await api({
        toastSuccessMessage: 'Notification sent successfully',
      }).notifyProposal({
        proposalPk,
        ignoreNotifiedFlag,
      });

      refreshTableData();
    });
  };

  const deleteProposals = (): void => {
    getSelectedProposalPks().forEach(async (proposalPk) => {
      await api().deleteProposal({ proposalPk });

      refreshTableData();
    });
  };
  let successCount = 0;
  let failCount = 0;
  const { enqueueSnackbar } = useSnackbar();
  const suppressednackbarAPI = useDataApi(true);
  const sendProposalsToManagementDecision = async (): Promise<void> => {
    await Promise.all(
      getSelectedProposalPks().map(async (proposalPk) => {
        const administrationValues = {
          proposalPk: proposalPk,
          commentForUser: null,
          commentForManagement: null,
          finalStatus: null,
          managementTimeAllocations: null,
          managementDecisionSubmitted: true,
        };
        const inputvals: AdministrationFormData = administrationValues;
        try {
          await suppressednackbarAPI().administrationProposal(inputvals);
          successCount += 1;
        } catch {
          failCount += 1;
        }
      })
    );
    refreshTableData();
    enqueueSnackbar(
      `${successCount} management decision(s) were submitted and ${failCount} failed.`,
      {
        variant: 'info',
        className: 'snackbar-info',
        autoHideDuration: 5000,
      }
    );
  };

  const assignProposalsToFaps = async (
    fapInstsruments: FapInstrumentInput[]
  ): Promise<void> => {
    const shouldRemoveAssignments = fapInstsruments.every(
      (fapInstrument) => !fapInstrument.fapId
    );

    if (!shouldRemoveAssignments) {
      if (!fapInstsruments.length) {
        return;
      }

      await api({
        toastSuccessMessage: `Proposal/s assigned to the selected ${t('fap')} successfully!`,
      }).assignProposalsToFaps({
        proposalPks: getSelectedProposalPks(),
        fapInstruments: fapInstsruments,
      });
    } else {
      const fapIdsFromSelectedProposals =
        getSelectedProposalsData()
          .map(
            (selectedProposal) =>
              selectedProposal.fapInstruments
                ?.filter((fapInstrument) => !!fapInstrument.fapId)
                .map((fapInstrument) => fapInstrument.fapId) || []
          )
          .flat() || [];

      await api({
        toastSuccessMessage: 'Proposal/s removed from the Fap successfully!',
      }).removeProposalsFromFaps({
        proposalPks: getSelectedProposalPks(),
        fapIds: getUniqueArray(fapIdsFromSelectedProposals),
      });
    }
    refreshTableData();
  };

  const assignProposalsToInstruments = async (
    instruments: InstrumentMinimalFragment[] | null,
    fapInstruments: FapInstrumentInput[] = []
  ): Promise<void> => {
    if (instruments?.length) {
      await api({
        toastSuccessMessage: `Proposal/s assigned to the selected ${i18n.format(
          t('instrument'),
          'lowercase'
        )} successfully!`,
      }).assignProposalsToInstruments({
        proposalPks: getSelectedProposalPks(),
        instrumentIds: instruments.map((instrument) => instrument.id),
        // NOTE: Entries without a fapId are an explicit request to remove the
        // FAP of that instrument, so they must not be filtered out here.
        fapInstruments: fapInstruments.length ? fapInstruments : undefined,
      });
    } else {
      await api({
        toastSuccessMessage: `Proposal/s removed from the ${i18n.format(
          t('instrument'),
          'lowercase'
        )} successfully!`,
      }).removeProposalsFromInstrument({
        proposalPks: getSelectedProposalPks(),
      });
    }

    refreshTableData();
  };

  const cloneProposalsToCall = async (call: Call) => {
    const proposalPks = getSelectedProposalPks();
    if (!call?.id || !proposalPks.length) {
      return;
    }

    await api({
      toastSuccessMessage: 'Proposal/s cloned successfully',
    }).cloneProposals({
      callId: call.id,
      proposalsToClonePk: proposalPks,
    });

    refreshTableData();
  };

  const changeStatusOnProposals = async (
    workflowStatus: WorkflowStatus,
    statusActionsWorkflowConnectionId?: number
  ) => {
    const proposalPks = getSelectedProposalPks();
    if (workflowStatus?.workflowStatusId && proposalPks.length) {
      const shouldAddPluralLetter = proposalPks.length > 1 ? 's' : '';
      await api({
        toastSuccessMessage: `Proposal${shouldAddPluralLetter} status changed successfully!`,
      }).changeProposalsStatus({
        proposalPks: proposalPks,
        workflowStatusId: workflowStatus.workflowStatusId,
        statusActionsWorkflowConnectionId: statusActionsWorkflowConnectionId,
      });
      refreshTableData();
    }
  };

  const handleBulkTechnicalReviewsReassign = () => {
    const currentUserAssignedSelectTechReviews: ReviewData[] = [];

    const selectedProposals = getSelectedProposalsData();

    for (const proposal of selectedProposals) {
      const { technicalReviews } = proposal;
      if (technicalReviews?.length) {
        for (const techReview of technicalReviews) {
          const instrument = proposal.instruments?.find(
            (inst) => inst.id === techReview.instrumentId
          );

          if (instrument) {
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

  const sortDirection = searchParams.get('sortDirection');

  columns = setSortDirectionOnSortField(
    columns,
    searchParams.get('sortField'),
    sortDirection == PaginationSortDirection.ASC
      ? PaginationSortDirection.ASC
      : sortDirection == PaginationSortDirection.DESC
        ? PaginationSortDirection.DESC
        : undefined
  );

  const reviewModal = searchParams.get('reviewModal');
  const proposalId = searchParams.get('proposalId');

  const parsedReviewModalPk = reviewModal != null ? parseInt(reviewModal) : NaN;
  const reviewModalPk = Number.isInteger(parsedReviewModalPk)
    ? parsedReviewModalPk
    : null;

  // when we receive a link redirect, this table may not have the proposal data
  const proposalToReview = tableData.find(
    (proposal) =>
      (reviewModalPk != null && proposal.primaryKey === reviewModalPk) ||
      (proposalId != null && proposal.proposalId === proposalId)
  );

  // The proposal can live outside the currently loaded page of results, so fall
  // back to the primary key from the URL. ProposalReviewContent fetches the
  // proposal by primary key itself, it does not rely on the table data.
  const proposalPkToReview = proposalToReview?.primaryKey ?? reviewModalPk;

  const userOfficerProposalReviewTabs = [
    PROPOSAL_MODAL_TAB_NAMES.PROPOSAL_INFORMATION,
    ...(isTechnicalReviewEnabled
      ? [PROPOSAL_MODAL_TAB_NAMES.TECHNICAL_REVIEW]
      : []),
    ...(isFapEnabled ? [PROPOSAL_MODAL_TAB_NAMES.REVIEWS] : []),
    ...(isAdminEnabled ? [PROPOSAL_MODAL_TAB_NAMES.ADMIN] : []),
    ...(isLogsEnabled ? [PROPOSAL_MODAL_TAB_NAMES.LOGS] : []),
  ];

  const fetchRemoteProposalsData = (tableQuery: Query<ProposalViewData>) =>
    new Promise<QueryResult<ProposalViewData>>((resolve, reject) => {
      try {
        const [orderBy] = tableQuery.orderByCollection;
        const {
          callId,
          instrumentFilter,
          proposalStatusId,
          questionaryIds,
          text,
          questionFilter,
          referenceNumbers,
        } = proposalFilter;
        api()
          .getProposalsCore({
            filter: {
              callId: callId,
              instrumentFilter: instrumentFilter,
              proposalStatusId: proposalStatusId,
              questionaryIds: questionaryIds,
              referenceNumbers: referenceNumbers,
              questionFilter: questionFilter && {
                ...questionFilter,
                value:
                  JSON.stringify({ value: questionFilter?.value }) ?? undefined,
              }, // We wrap the value in JSON formatted string, because GraphQL can not handle UnionType input
              text: text,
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
          .then(({ proposalsView }) => {
            const tableData =
              proposalsView?.proposalViews.map((proposal) => {
                const selection = new Set(searchParams.getAll('selection'));
                const proposalData = {
                  ...proposal,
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
            setTotalCount(proposalsView?.totalCount || 0);

            resolve({
              data: tableData,
              page: tableQuery.page,
              totalCount: proposalsView?.totalCount || 0,
            });
          })
          .catch((error) => reject(error));
      } catch (error) {
        reject(error);
      }
    });

  const fetchProposalCoreBasicData = async () => {
    const {
      callId,
      instrumentFilter,
      proposalStatusId,
      questionaryIds,
      text,
      questionFilter,
      referenceNumbers,
    } = proposalFilter;

    const { proposalsView } = await api().getProposalCoreBasic({
      filter: {
        callId: callId,
        instrumentFilter: instrumentFilter,
        proposalStatusId: proposalStatusId,
        questionaryIds: questionaryIds,
        referenceNumbers: referenceNumbers,
        questionFilter: questionFilter && {
          ...questionFilter,
          value: JSON.stringify({ value: questionFilter?.value }) ?? undefined,
        }, // We wrap the value in JSON formatted string, because GraphQL can not handle UnionType input
        text: text,
      },
      searchText: searchParams.get('search'),
    });

    return proposalsView?.proposalViews;
  };

  const selectedProposalsData = getSelectedProposalsData();

  const pageSize = searchParams.get('pageSize');
  const page = searchParams.get('page');
  const search = searchParams.get('search');
  const shouldShowSelectAllAction =
    totalCount > (pageSize ? +pageSize : DEFAULT_PAGE_SIZE)
      ? SELECT_ALL_ACTION_TOOLTIP
      : undefined;
  const allPrefetchedProposalsSelected =
    totalCount === searchParams.getAll('selection').length;

  const proposalFapInstruments = selectedProposalsData
    .filter((item) => !!item.instruments)
    .map((selectedProposal) => selectedProposal.fapInstruments)
    .flat();

  // NOTE: Not flattened on purpose: the selected proposals can have a different
  // FAP on the same instrument and the assignment dialog needs to know which
  // proposal each of them belongs to.
  const proposalFapInstrumentsByProposal = selectedProposalsData
    .filter((item) => !!item.instruments)
    .map((selectedProposal) => selectedProposal.fapInstruments || []);

  const proposalsInstruments = selectedProposalsData
    .filter((item) => !!item.instruments)
    .map((selectedProposal) => selectedProposal.instruments);

  const tableActions: Action<ProposalViewData>[] = [
    {
      icon: ApprovalIcon,
      tooltip: 'Submit management decision',
      onClick: () => {
        confirm(
          () => {
            sendProposalsToManagementDecision();
          },
          {
            title: 'Submit Management Decision',
            description: `This action will submit the management decision for ${selectedProposalsData.length} proposal(s).`,
          }
        )();
      },
      position: 'toolbarOnSelect',
    },
    {
      icon: FileCopy,
      tooltip: 'Clone proposals to call',
      onClick: () =>
        runWithMultiSelectConfirm(() => {
          setOpenCallSelection(true);
        }),
      position: 'toolbarOnSelect',
    },
    {
      icon: GetAppIconComponent,
      tooltip: 'Download proposals',
      onClick: (event): void => {
        handleDownloadActionClick(event);
      },
      position: 'toolbarOnSelect',
    },
    {
      icon: ExportIcon,
      tooltip: 'Export proposals in excel',
      onClick: (): void => {
        downloadXLSXProposal(
          searchParams
            .getAll('selection')
            .filter((item): item is string => !!item)
            .map((item) => +item),
          selectedProposalsData?.[0].title
        );
      },
      position: 'toolbarOnSelect',
    },
    {
      icon: DeleteIcon,
      tooltip: 'Delete proposals',
      onClick: () => {
        confirm(
          () => {
            deleteProposals();
          },
          {
            title: 'Delete proposals',
            description: `This action will delete ${selectedProposalsData.length} proposal(s) and all data associated with them.`,
          }
        )();
      },
      position: 'toolbarOnSelect',
    },
    {
      icon: ChangeProposalStatusIcon,
      tooltip: 'Change proposal status',
      onClick: () => {
        setOpenChangeProposalStatus(true);
      },
      position: 'toolbarOnSelect',
    },
    {
      icon: EmailIcon,
      tooltip: 'Notify users final result',
      onClick: () => {
        setOpenNotifyProposal(true);
      },
      position: 'toolbarOnSelect',
    },
    {
      tooltip: shouldShowSelectAllAction,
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
          const selectedProposalsData = await fetchProposalCoreBasicData();

          if (!selectedProposalsData) {
            return;
          }

          // NOTE: Adding the missing data in the tableData state variable because some proposal group actions use additional data than primaryKey.
          const newTableData = selectedProposalsData?.map((sp) => {
            const foundProposalData = tableData.find(
              (td) => td.primaryKey === sp.primaryKey
            );

            if (foundProposalData) {
              return foundProposalData;
            } else {
              return sp as ProposalViewData;
            }
          });

          setTableData(newTableData);

          setSearchParams((searchParams) => {
            searchParams.delete('selection');
            selectedProposalsData.forEach((proposal) => {
              searchParams.append('selection', proposal.primaryKey.toString());
            });

            return searchParams;
          });
          refreshTableData();
        }

        setAllProposalSelectionLoading(false);
      },
      position: 'toolbarOnSelect',
    },
  ];

  isInstrumentManagementEnabled &&
    tableActions.push({
      icon: ScienceIconComponent,
      tooltip: `Assign/Remove ${i18n.format(t('instrument'), 'lowercase')}`,
      onClick: () => {
        setOpenInstrumentAssignment(true);
      },
      position: 'toolbarOnSelect',
    });

  isTechnicalReviewEnabled &&
    tableActions.push({
      icon: ReduceCapacityIconComponent,
      tooltip: 'Reassign selected technical reviews',
      onClick: () => {
        runWithMultiSelectConfirm(handleBulkTechnicalReviewsReassign);
      },
      position: 'toolbarOnSelect',
    });

  isFapEnabled &&
    tableActions.push({
      icon: GroupWorkIcon,
      tooltip: 'Assign proposals to FAP',
      onClick: () => {
        setOpenAssignment(true);
      },
      position: 'toolbarOnSelect',
    });

  return (
    <>
      <Dialog
        aria-labelledby="simple-modal-title"
        aria-describedby="simple-modal-description"
        open={openAssignment}
        onClose={(): void => setOpenAssignment(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogContent>
          <AssignProposalsToFaps
            assignProposalsToFaps={assignProposalsToFaps}
            close={(): void => setOpenAssignment(false)}
            proposalFapInstruments={proposalFapInstruments}
            proposalInstruments={proposalsInstruments}
          />
        </DialogContent>
      </Dialog>
      <Dialog
        aria-labelledby="simple-modal-title"
        aria-describedby="simple-modal-description"
        open={openInstrumentAssignment}
        onClose={(): void => setOpenInstrumentAssignment(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogContent>
          <AssignProposalsToInstruments
            assignProposalsToInstruments={assignProposalsToInstruments}
            close={(): void => setOpenInstrumentAssignment(false)}
            callIds={selectedProposalsData.map(
              (selectedProposal) => selectedProposal.callId
            )}
            instrumentIds={selectedProposalsData
              .map((selectedProposal) =>
                (selectedProposal.instruments || []).map(
                  (instrument) => instrument.id
                )
              )
              .flat()}
            isFapEnabled={isFapEnabled}
            proposalFapInstruments={proposalFapInstrumentsByProposal}
          />
        </DialogContent>
      </Dialog>
      <Dialog
        aria-labelledby="simple-modal-title"
        aria-describedby="simple-modal-description"
        open={openNotifiyProposal}
        maxWidth="sm"
        onClose={(): void => setOpenNotifyProposal(false)}
        fullWidth
      >
        <DialogContent>
          <NotifyProposal
            close={(): void => setOpenNotifyProposal(false)}
            ignoreNotifiedFlag={emailProposals}
          />
        </DialogContent>
      </Dialog>
      <Dialog
        aria-labelledby="simple-modal-title"
        aria-describedby="simple-modal-description"
        open={openChangeProposalStatus}
        maxWidth="lg"
        onClose={(): void => setOpenChangeProposalStatus(false)}
        fullWidth
      >
        <DialogContent>
          <ChangeProposalStatus
            changeStatusOnProposals={changeStatusOnProposals}
            close={(): void => setOpenChangeProposalStatus(false)}
            selectedProposals={selectedProposalsData}
          />
        </DialogContent>
      </Dialog>
      <Dialog
        aria-labelledby="simple-modal-title"
        aria-describedby="simple-modal-description"
        open={openCallSelection}
        onClose={(): void => setOpenCallSelection(false)}
      >
        <DialogContent>
          <CallSelectModalOnProposalsClone
            cloneProposalsToCall={cloneProposalsToCall}
            close={(): void => setOpenCallSelection(false)}
            isUserOfficeView={true}
          />
        </DialogContent>
      </Dialog>
      <Dialog
        aria-labelledby="simple-modal-title"
        aria-describedby="simple-modal-description"
        open={openDownloadAttachment}
        onClose={(): void => setOpenDownloadAttachment(false)}
      >
        <DialogContent>
          <ProposalAttachmentDownload
            close={(): void => setOpenDownloadAttachment(false)}
            referenceNumbers={selectedProposalsData.map(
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
      {!!bulkReassignData.length && (
        <TechnicalBulkReassignModal
          reviews={bulkReassignData}
          setReviews={(refetch, resetSelection) => {
            setBulkReassignData([]);
            refetch && refreshTableData();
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
      <TableActionsDropdownMenu
        event={actionsMenuAnchorElement}
        handleClose={handleClose}
      />
      <ProposalReviewModal
        title={
          proposalToReview
            ? `View proposal: ${proposalToReview.title} (${proposalToReview.proposalId})`
            : 'View proposal'
        }
        proposalReviewModalOpen={proposalPkToReview != null}
        setProposalReviewModalOpen={() => {
          const from = searchParams.get('from');

          if (searchParams.get('proposalId')) {
            setProposalFilter({
              ...proposalFilter,
              referenceNumbers: undefined,
            });
          }

          if (from) {
            // Return to the page that opened the modal (e.g. Experiments),
            // restoring its filters, instead of staying on /Proposals.
            navigate(decodeURIComponent(from), { replace: true });

            return;
          }

          setSearchParams((searchParams) => {
            searchParams.delete('reviewModal');
            searchParams.delete('proposalId');
            searchParams.delete('modalTab');

            return searchParams;
          });

          refreshTableData();
        }}
      >
        <ProposalReviewContent
          proposalPk={proposalPkToReview}
          tabNames={userOfficerProposalReviewTabs}
        />
      </ProposalReviewModal>
      <MaterialTable
        tableRef={tableRef}
        icons={tableIcons}
        title={
          <Typography variant="h6" component="h2">
            Proposals
          </Typography>
        }
        columns={columns}
        data={fetchRemoteProposalsData}
        localization={{
          toolbar: {
            nRowsSelected: `${searchParams.getAll('selection').length} row(s) selected`,
          },
        }}
        components={{
          Toolbar: ToolbarWithSelectAllPrefetched,
        }}
        onPageChange={(page) => {
          setSearchParams((searchParams) => {
            searchParams.set('page', page.toString());

            return searchParams;
          });
        }}
        onRowsPerPageChange={(pageSize) => {
          setSearchParams((searchParams) => {
            searchParams.set('pageSize', pageSize.toString());
            searchParams.set('page', '0');

            return searchParams;
          });
        }}
        onSearchChange={(searchText) => {
          setSearchParams((searchParams) => {
            if (searchText) {
              searchParams.set('search', searchText);
              searchParams.set('page', '0');
            } else {
              searchParams.delete('search');
            }

            return searchParams;
          });
        }}
        onSelectionChange={(selectedItems) => {
          if (selectedItems.length) {
            setSearchParams((searchParams) => {
              searchParams.delete('selection');
              selectedItems.map((selectedItem) =>
                searchParams.append(
                  'selection',
                  selectedItem.primaryKey.toString()
                )
              );

              return searchParams;
            });
          } else {
            setSearchParams((searchParams) => {
              searchParams.delete('selection');

              return searchParams;
            });
          }
        }}
        options={{
          search: true,
          searchText: search || undefined,
          selection: isReadOnly ? false : true,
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
          pageSize: pageSize ? +pageSize : undefined,
          initialPage: page ? +page : 0,
        }}
        actions={tableActions}
        onChangeColumnHidden={(columnChange) => {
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
        }}
        onOrderCollectionChange={(orderByCollection) => {
          const [orderBy] = orderByCollection;

          if (!orderBy) {
            setSearchParams((searchParams) => {
              searchParams.delete('sortField');
              searchParams.delete('sortDirection');

              return searchParams;
            });
          } else {
            setSearchParams((searchParams) => {
              searchParams.set('sortField', orderBy.orderByField);
              searchParams.set('sortDirection', orderBy.orderDirection);

              return searchParams;
            });
          }
        }}
      />
    </>
  );
};

export default React.memo(withConfirm(ProposalTableOfficer), isEqual);
