import { DropResult } from '@hello-pangea/dnd';
import { Column } from '@material-table/core';
import Archive from '@mui/icons-material/Archive';
import Grid4x4Icon from '@mui/icons-material/Grid4x4';
import GridOnIcon from '@mui/icons-material/GridOn';
import Unarchive from '@mui/icons-material/Unarchive';
import DialogContent from '@mui/material/DialogContent';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import Grid from '@mui/material/Grid';
import Paper from '@mui/material/Paper';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';
import React, {
  useCallback,
  ReactElement,
  SetStateAction,
  useMemo,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';

import i18n from 'i18n';

import ScienceIcon from 'components/common/icons/ScienceIcon';
import StyledDialog from 'components/common/StyledDialog';
import SuperMaterialTable from 'components/common/SuperMaterialTable';
import { UserRole } from 'generated/sdk';
import { graphql } from 'gql';
import { CallsTable_CallsQuery } from 'gql/graphql';
import { useFormattedDateTime } from 'hooks/admin/useFormattedDateTime';
import { useCheckAccess } from 'hooks/common/useCheckAccess';
import { useQuery } from 'hooks/common/useQuery';
import { useRequestWithFeedback } from 'hooks/common/useRequest';
import { useDownloadXLSXCallFap } from 'hooks/fap/useDownloadXLSXCallFap';
import { useDownloadXLSXManagementDecision } from 'hooks/managementDecision/useDownloadXLSXManagementDecision';
import { tableIcons } from 'utils/materialIcons';
import { FunctionType } from 'utils/utilTypes';
import withConfirm from 'utils/withConfirm';

import AssignedInstrumentsTable, {
  AssignedInstrument,
} from './AssignedInstrumentsTable';
import AssignInstrumentsToCall from './AssignInstrumentsToCall';
import CallReorder from './CallOrderEditor';
import CallStatusFilter, {
  CallStatus,
  CallStatusFilters,
} from './CallStatusFilter';
import CreateUpdateCall from './CreateUpdateCall';

const CallsTableCallsQuery = graphql(`
  query CallsTable_Calls($filter: CallsFilter) {
    calls(filter: $filter, sortField: "sort_order", sortDirection: asc) {
      id
      shortCode
      description
      startCall
      endCall
      referenceNumberFormat
      allocationTimeUnit
      isActive
      proposalCount
      proposalWorkflow {
        name
      }
      experimentWorkflow {
        name
      }
      template {
        name
      }
      faps {
        id
      }
      instruments {
        id
        name
        shortCode
        description
        availabilityTime
        fapId
        fap {
          code
        }
      }
    }
  }
`);

type CallRow = NonNullable<CallsTable_CallsQuery['calls']>[number];

const SetCallActiveMutation = graphql(`
  mutation CallsTable_SetCallActive($id: Int!, $isActive: Boolean!) {
    updateCall(updateCallInput: { id: $id, isActive: $isActive }) {
      id
    }
  }
`);

const UpdateCallOrderMutation = graphql(`
  mutation CallsTable_UpdateCallOrder($data: [CallOrderArray!]!) {
    updateCallOrder(callOrderInput: { data: $data })
  }
`);

const DeleteCallMutation = graphql(`
  mutation CallsTable_DeleteCall($id: Int!) {
    deleteCall(id: $id) {
      id
    }
  }
`);

const getFilterStatus = (
  callStatus: CallStatusFilters,
  archived: boolean
): Partial<
  Record<
    | 'isEnded'
    | 'isEndedInternal'
    | 'isCallEndedByEvent'
    | 'isActive'
    | 'isCallUpcoming',
    boolean
  >
> => {
  if (callStatus === CallStatus.ALL) {
    return {
      isActive: archived,
    }; // if set to ALL we don't filter by status
  }

  if (callStatus === CallStatus.CLOSED) {
    return {
      isEnded: callStatus === CallStatus.CLOSED,
      isActive: archived,
    };
  } else {
    return {
      isCallUpcoming: true,
      isActive: archived,
    };
  }
};
interface Options {
  title: string;
  description: ReactElement | string | null;
}

export type WithConfirmType = (
  callback: FunctionType,
  params: Options
) => FunctionType;
export interface CallTableProps {
  isArchivedTab: boolean;
  confirm: WithConfirmType;
}
const CallsTable = ({ confirm, isArchivedTab }: CallTableProps) => {
  const { request } = useRequestWithFeedback();
  const { t } = useTranslation();
  const { timezone, toFormattedDateTime } = useFormattedDateTime({
    shouldUseTimeZone: true,
  });
  const [assigningInstrumentsCallId, setAssigningInstrumentsCallId] = useState<
    number | null
  >(null);
  const isUserOfficer = useCheckAccess([UserRole.USER_OFFICER]);

  const [searchParam, setSearchParam] = useSearchParams({
    callStatus: CallStatus.ALL,
  });

  const exportFapData = useDownloadXLSXCallFap();
  const exportManagementDecisionData = useDownloadXLSXManagementDecision();
  const search = searchParam.get('search');
  const [isCallReorderMode, setIsCallReorderMode] = useState(false);
  let callStatus = searchParam.get('callStatus');

  if (!isArchivedTab) {
    callStatus = CallStatus.ALL;
  }
  const {
    data,
    loading: loadingCalls,
    refetch,
    setData,
  } = useQuery(CallsTableCallsQuery, {
    filter: getFilterStatus(
      (callStatus as CallStatusFilters) ?? CallStatus.ALL,
      isArchivedTab
    ),
  });
  const calls = useMemo(() => data?.calls ?? [], [data]);
  const setCalls = useCallback(
    (action: SetStateAction<CallRow[]>) =>
      setData((prev) => ({
        calls:
          typeof action === 'function' ? action(prev?.calls ?? []) : action,
      })),
    [setData]
  );

  const handleStatusFilterChange = (callStatus: CallStatus) => {
    setSearchParam((searchParam) => {
      searchParam.set('callStatus', callStatus);

      return searchParam;
    });
  };

  // NOTE: Here we keep the columns inside the component just because of the timezone shown in the title
  const columns: Column<CallRow>[] = [
    { title: 'Short Code', field: 'shortCode' },
    {
      title: `Start Date (${timezone})`,
      render: (rowdata) => toFormattedDateTime(rowdata.startCall),
      field: 'startCall',
      customSort: (a: CallRow, b: CallRow) =>
        new Date(a.startCall).getTime() - new Date(b.startCall).getTime(),
    },
    {
      title: `End Date (${timezone})`,
      render: (rowdata) => toFormattedDateTime(rowdata.endCall),
      field: 'endCall',
      customSort: (a: CallRow, b: CallRow) =>
        new Date(a.endCall).getTime() - new Date(b.endCall).getTime(),
    },
    {
      title: 'Reference number format',
      field: 'referenceNumberFormat',
      emptyValue: '-',
    },
    {
      title: 'Proposal Workflow',
      field: 'proposalWorkflow.name',
      emptyValue: '-',
    },
    {
      title: 'Experiment Workflow',
      field: 'experimentWorkflow.name',
      emptyValue: '-',
    },
    {
      title: 'Proposal template',
      field: 'template.name',
      emptyValue: '-',
    },
    {
      title: '#' + i18n.format(t('Instrument'), 'plural'),
      render: (data) => data.instruments.length,
    },
    {
      title: '#Proposals',
      field: 'proposalCount',
    },
    {
      title: '#' + i18n.format(t('FAP'), 'plural'),
      render: (data) => data.faps?.length,
    },
  ];

  const assignInstrumentsToCall = useCallback(
    (callId: number, instruments: AssignedInstrument[]) => {
      if (calls) {
        const callsWithInstruments = calls.map((callItem) => {
          if (callItem.id === callId) {
            return {
              ...callItem,
              instruments: instruments,
            };
          } else {
            return callItem;
          }
        });
        setCalls(callsWithInstruments);
        setAssigningInstrumentsCallId(null);
      }
    },
    [calls, setCalls, setAssigningInstrumentsCallId]
  );

  const changeCallActiveStatus = (call: CallRow) => {
    const shouldActivateCall = !call.isActive;
    confirm(
      async () => {
        await request(
          SetCallActiveMutation,
          { id: call.id, isActive: shouldActivateCall },
          {
            toastSuccessMessage: `Call ${
              shouldActivateCall ? 'activated' : 'deactivated'
            } successfully`,
          }
        );

        const newCallsArray = calls.filter(
          (objectItem) => objectItem.id !== call.id
        );
        setCalls(newCallsArray);
      },
      {
        title: `${shouldActivateCall ? 'Activate' : 'Deactivate'} call`,
        description: `Are you sure you want to ${
          shouldActivateCall ? 'activate' : 'deactivate'
        } this call?`,
      }
    )();
  };

  const deleteCall = async (id: number | string) => {
    const idAsInt = parseInt(id as string);
    try {
      await request(
        DeleteCallMutation,
        { id: idAsInt },
        { toastSuccessMessage: 'Call deleted successfully' }
      );
      const newObjectsArray = calls.filter(
        (objectItem) => objectItem.id !== idAsInt
      );
      setCalls(newObjectsArray);

      return true;
    } catch {
      return false;
    }
  };

  const ScienceIconComponent = () => <ScienceIcon />;

  const AssignedInstruments = React.useCallback(
    ({ rowData }: Record<'rowData', CallRow>) => {
      const removeAssignedInstrumentFromCall = (
        updatedInstruments: AssignedInstrument[],
        callToRemoveFromId: number
      ) => {
        if (calls) {
          const callsWithRemovedInstrument = calls.map((callItem) => {
            if (callItem.id === callToRemoveFromId) {
              return {
                ...callItem,
                instruments: updatedInstruments,
              };
            } else {
              return callItem;
            }
          });

          setCalls(callsWithRemovedInstrument);
          setAssigningInstrumentsCallId(null);
        }
      };

      const setInstrumentAvailabilityTime = (
        updatedInstruments: AssignedInstrument[],
        updatingCallId: number
      ) => {
        if (calls) {
          const callsWithInstrumentAvailabilityTime = calls.map((callItem) => {
            if (callItem.id === updatingCallId) {
              return {
                ...callItem,
                instruments: updatedInstruments,
              };
            } else {
              return callItem;
            }
          });

          setCalls(callsWithInstrumentAvailabilityTime);
        }
      };

      return (
        <AssignedInstrumentsTable
          call={rowData}
          assignInstrumentsToCall={(instruments) =>
            assignInstrumentsToCall(rowData.id, instruments)
          }
          removeAssignedInstrumentFromCall={removeAssignedInstrumentFromCall}
          setInstrumentAvailabilityTime={setInstrumentAvailabilityTime}
        />
      );
    },
    [calls, setCalls, assignInstrumentsToCall]
  );

  const callAssignments = calls.find(
    (callItem) => callItem.id === assigningInstrumentsCallId
  );

  const createModal = (
    onUpdate: FunctionType<void, [CallRow | null]>,
    onCreate: FunctionType<void, [CallRow | null]>,
    editCall: CallRow | null
  ) => (
    <CreateUpdateCall
      callId={editCall?.id ?? null}
      close={(saved): void => {
        !!editCall ? onUpdate(null) : onCreate(null);
        if (saved) {
          refetch();
        }
      }}
    />
  );
  const reorder = (
    list: CallRow[],
    startIndex: number,
    endIndex: number
  ): CallRow[] => {
    const result = Array.from(list);
    const [removed] = result.splice(startIndex, 1);
    result.splice(endIndex, 0, removed);

    return result;
  };

  const onDragEnd = (result: DropResult): void => {
    if (!result.destination) return;
    const reorderedCalls = reorder(
      calls,
      result.source.index,
      result.destination.index
    );

    const updatedCalls = reorderedCalls.map((item, index) => ({
      ...item,
      sort_order: index,
    }));

    setCalls(updatedCalls);

    const callOrderList = updatedCalls.map((item) => ({
      callId: item.id,
      sort_order: item.sort_order,
    }));

    request(UpdateCallOrderMutation, { data: callOrderList })
      .then(refetch)
      .catch(() => {
        throw new Error('Failed to update call order');
      });
  };

  return (
    <div data-cy="calls-table">
      <Grid container spacing={2}>
        <Grid
          size={{
            sm: 3,
            xs: 12,
          }}
        >
          <CallStatusFilter
            show={isArchivedTab && !isCallReorderMode}
            callStatus={callStatus ?? CallStatus.ALL}
            onChange={handleStatusFilterChange}
          />
        </Grid>
      </Grid>
      {callStatus === CallStatus.OPENUPCOMING && (
        <FormGroup
          row
          style={{ justifyContent: 'flex-end', paddingBottom: '25px' }}
        >
          <FormControlLabel
            data-cy="order-calls-button"
            control={
              <Switch
                checked={isCallReorderMode}
                onChange={(): void => {
                  if (!isCallReorderMode) {
                    refetch();
                  }
                  setIsCallReorderMode(!isCallReorderMode);
                }}
              />
            }
            label="Order calls mode"
          />
        </FormGroup>
      )}
      {isCallReorderMode && (
        <div>
          <Typography variant="h6" component="h2">
            Drag to order calls
          </Typography>
          <Paper>
            <CallReorder items={calls} onDragEnd={onDragEnd} />
          </Paper>
        </div>
      )}
      {assigningInstrumentsCallId && (
        <StyledDialog
          aria-labelledby="simple-modal-title"
          aria-describedby="simple-modal-description"
          open={!!assigningInstrumentsCallId}
          onClose={(): void => setAssigningInstrumentsCallId(null)}
          maxWidth="xl"
          fullWidth
          title={`Assign Instruments to the selected call - ${calls.find((callItem) => callItem.id === assigningInstrumentsCallId)?.shortCode}`}
        >
          <DialogContent>
            <AssignInstrumentsToCall
              assignedInstruments={callAssignments?.instruments}
              callId={assigningInstrumentsCallId}
              assignInstrumentsToCall={(instruments) =>
                assignInstrumentsToCall(assigningInstrumentsCallId, instruments)
              }
            />
          </DialogContent>
        </StyledDialog>
      )}
      {!isCallReorderMode && (
        <SuperMaterialTable
          createModal={createModal}
          setData={setCalls}
          delete={deleteCall}
          hasAccess={{
            create: isUserOfficer && isArchivedTab,
            update: isUserOfficer,
            remove: isUserOfficer,
          }}
          icons={tableIcons}
          title={
            <Typography variant="h6" component="h2">
              Calls
            </Typography>
          }
          columns={columns}
          data={calls}
          isLoading={loadingCalls}
          detailPanel={[
            {
              tooltip: 'Show ' + i18n.format(t('instrument'), 'plural'),
              render: AssignedInstruments,
            },
          ]}
          options={{
            search: true,
            searchText: search || undefined,
          }}
          actions={[
            {
              icon: ScienceIconComponent,
              tooltip: 'Assign ' + t('instrument'),
              onClick: (event, rowData): void =>
                setAssigningInstrumentsCallId((rowData as CallRow).id),
              position: 'row',
            },
            (rowData) => ({
              icon: rowData.isActive ? Archive : Unarchive,
              tooltip: `${rowData.isActive ? 'Archive' : 'Unarchive'} call`,
              onClick: (): void => changeCallActiveStatus(rowData),
              position: 'row',
            }),
            (rowData) => ({
              icon: GridOnIcon,
              tooltip: `Export ${t('FAP')} Data`,
              onClick: (): void => exportFapData(rowData.id, rowData.shortCode),
              position: 'row',
            }),
            (rowData) => ({
              icon: Grid4x4Icon,
              tooltip: `Export Management Decision Data`,
              onClick: (): void =>
                exportManagementDecisionData(rowData.id, rowData.shortCode),
              position: 'row',
            }),
          ]}
          persistUrlQueryParams={true}
        />
      )}
    </div>
  );
};

export default withConfirm(CallsTable);
