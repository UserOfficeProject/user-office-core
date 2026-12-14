import { Column, EditComponentProps } from '@material-table/core';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import React, { ChangeEvent, useContext } from 'react';
import { useTranslation } from 'react-i18next';

import i18n from 'i18n';

import MaterialTable from 'components/common/DenseMaterialTable';
import { UserContext } from 'context/UserContextProvider';
import { UserRole } from 'generated/sdk';
import { graphql } from 'gql';
import {
  AssignedInstrumentsTable_UpdateFapMutation,
  Call,
  Fap,
  InstrumentWithAvailabilityTime,
} from 'gql/graphql';
import { useRequestWithFeedback } from 'hooks/common/useRequest';
import { useFapsData } from 'hooks/fap/useFapsData';
import { getMax32BitInteger } from 'utils/helperFunctions';
import { tableIcons } from 'utils/materialIcons';

const MAX_32_BIT_INTEGER = getMax32BitInteger();

const RemoveInstrumentMutation = graphql(`
  mutation AssignedInstrumentsTable_RemoveInstrument(
    $callId: Int!
    $instrumentId: Int!
  ) {
    removeAssignedInstrumentFromCall(
      removeAssignedInstrumentFromCallInput: {
        callId: $callId
        instrumentId: $instrumentId
      }
    ) {
      id
    }
  }
`);

const SetAvailabilityTimeMutation = graphql(`
  mutation AssignedInstrumentsTable_SetAvailabilityTime(
    $callId: Int!
    $instrumentId: Int!
    $availabilityTime: Int!
  ) {
    setInstrumentAvailabilityTime(
      callId: $callId
      instrumentId: $instrumentId
      availabilityTime: $availabilityTime
    )
  }
`);

const UpdateFapMutation = graphql(`
  mutation AssignedInstrumentsTable_UpdateFap(
    $callId: Int!
    $instrumentId: Int!
    $fapId: Int
  ) {
    updateFapToCallInstrument(
      updateFapToCallInstrumentInput: {
        callId: $callId
        instrumentId: $instrumentId
        fapId: $fapId
      }
    ) {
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

export type AssignedInstrument = Pick<
  InstrumentWithAvailabilityTime,
  'id' | 'name' | 'shortCode' | 'description' | 'availabilityTime' | 'fapId'
> & { fap?: Pick<Fap, 'code'> | null };

type AssignedInstrumentsTableProps = {
  call: Pick<Call, 'id' | 'allocationTimeUnit'> & {
    instruments: AssignedInstrument[];
  };
  removeAssignedInstrumentFromCall: (
    dataUpdate: AssignedInstrument[],
    callId: number
  ) => void;
  setInstrumentAvailabilityTime: (
    updatedInstruments: AssignedInstrument[],
    updatingCallId: number
  ) => void;
  assignInstrumentsToCall: (instruments: AssignedInstrument[]) => void;
};

const FapSelectionEditComponent = (
  props: EditComponentProps<AssignedInstrument> & {
    helperText?: string;
  }
) => {
  const { currentRole } = useContext(UserContext);
  const { faps: allActiveFaps, loadingFaps } = useFapsData({
    filter: '',
    active: true,
    role: currentRole as UserRole,
  });
  const { t } = useTranslation();

  const fapOptions =
    allActiveFaps?.map((fap) => ({
      label: fap.code,
      value: fap.id,
    })) || [];

  const value = fapOptions.find((item) => item.value === props.value) || null;

  return (
    <Autocomplete
      loading={loadingFaps}
      id="fapSelection"
      options={fapOptions}
      renderInput={(params) => (
        <TextField {...params} placeholder={t('FAP')} margin="none" />
      )}
      onChange={(_event, newValue) => {
        props.onChange(newValue?.value ?? null);
      }}
      value={value}
    />
  );
};

const AvailabilityTimeEditComponent = (
  props: EditComponentProps<AssignedInstrument> & {
    helperText?: string;
  }
) => (
  <TextField
    type="number"
    data-cy="availability-time"
    placeholder={props.columnDef.title}
    value={props.value || ''}
    onChange={(e: ChangeEvent<HTMLInputElement>) =>
      props.onChange(e.target.value)
    }
    required
    fullWidth
    error={props.error}
    helperText={props.helperText}
    margin="none"
    slotProps={{
      input: { inputProps: { max: MAX_32_BIT_INTEGER - 1, min: 1 } },
    }}
  />
);

const AssignedInstrumentsTable = ({
  call,
  removeAssignedInstrumentFromCall,
  setInstrumentAvailabilityTime,
  assignInstrumentsToCall,
}: AssignedInstrumentsTableProps) => {
  const { request } = useRequestWithFeedback();
  const { t } = useTranslation();

  const assignmentColumns: Column<AssignedInstrument>[] = [
    {
      title: 'Name',
      field: 'name',
      editable: 'never',
    },
    {
      title: 'Short code',
      field: 'shortCode',
      editable: 'never',
    },
    {
      title: 'Description',
      field: 'description',
      editable: 'never',
    },
    {
      title: t('FAP'),
      field: 'fapId',
      editable: 'onUpdate',
      emptyValue: '-',
      editComponent: FapSelectionEditComponent,
      render: (rowData: AssignedInstrument) => {
        return <span>{rowData.fap?.code}</span>;
      },
    },
    {
      title: `Availability time (${call.allocationTimeUnit}s)`,
      field: 'availabilityTime',
      editable: 'onUpdate',
      type: 'numeric',
      emptyValue: '-',
      editComponent: AvailabilityTimeEditComponent,
      align: 'left',
      validate: (
        rowData: AssignedInstrument & {
          tableData?: { editing: string };
        }
      ) => {
        // NOTE: Return valid state if the action is delete and not update
        if (rowData.tableData?.editing !== 'update') {
          return { isValid: true };
        }

        // NOTE: We sometimes don't know how much availability time is needed, so null is allowed
        if (rowData.availabilityTime === null) {
          return {
            isValid: true,
          };
        }

        if (rowData.availabilityTime && +rowData.availabilityTime > 0) {
          // NOTE: Preventing inputs grater than 32-bit integer.
          if (+rowData.availabilityTime >= MAX_32_BIT_INTEGER) {
            return {
              isValid: false,
              helperText: `Availability time can not be grater than ${
                MAX_32_BIT_INTEGER - 1
              }`,
            };
          }

          return { isValid: true };
        } else {
          return {
            isValid: false,
            helperText: 'Availability time must be a positive number',
          };
        }
      },
    },
  ];

  const removeAssignedInstrument = async (instrumentId: number) => {
    await request(
      RemoveInstrumentMutation,
      { callId: call.id, instrumentId },
      {
        toastSuccessMessage:
          'Assigned ' +
          i18n.format(t('instrument'), 'lowercase') +
          ' removed successfully!',
      }
    );

    const dataUpdate = call.instruments.filter(
      (instrumentItem) => instrumentItem.id !== instrumentId
    );
    removeAssignedInstrumentFromCall(dataUpdate, call.id);
  };

  const updateInstrument = async (instrumentUpdatedData: {
    id: number;
    availabilityTime: number | string;
  }) => {
    await request(
      SetAvailabilityTimeMutation,
      {
        callId: call.id,
        instrumentId: instrumentUpdatedData.id,
        availabilityTime: +instrumentUpdatedData.availabilityTime,
      },
      { toastSuccessMessage: 'Availability time set successfully!' }
    );

    const newUpdatedData = call.instruments.map((instrument) => ({
      ...instrument,
      availabilityTime:
        instrument.id === instrumentUpdatedData.id
          ? +instrumentUpdatedData.availabilityTime
          : instrument.availabilityTime,
    }));

    setInstrumentAvailabilityTime(newUpdatedData, call.id);
  };

  const updateFapToCallInstrument = async (
    instrumentUpdatedData: AssignedInstrument
  ) => {
    const response = await request(
      UpdateFapMutation,
      {
        callId: call.id,
        instrumentId: instrumentUpdatedData.id,
        fapId: instrumentUpdatedData.fapId,
      },
      { toastSuccessMessage: 'Fap updated successfully!' }
    );

    assignInstrumentsToCall(response.updateFapToCallInstrument.instruments);

    return response;
  };

  return (
    <>
      <Box
        sx={{
          '& tr:last-child td': {
            border: 'none',
            textAlign: 'left',
          },
          '& .MuiPaper-root': {
            padding: '0 40px',
            backgroundColor: '#fafafa',
          },
        }}
        data-cy="call-instrument-assignments-table"
      >
        <MaterialTable
          icons={tableIcons}
          columns={assignmentColumns}
          title={
            'Assigned ' +
            i18n.format(i18n.format(t('instrument'), 'plural'), 'lowercase')
          }
          data={call.instruments}
          editable={{
            onRowDelete: (
              rowAssignmentsData: AssignedInstrument
            ): Promise<void> => removeAssignedInstrument(rowAssignmentsData.id),
            onRowUpdate: (instrumentUpdatedData) => {
              const selectedInstrument = call.instruments.find(
                (instrument) => instrument.id === instrumentUpdatedData.id
              );
              const instrumentUpdatePromise = new Promise<void>(
                (resolve, reject) => {
                  if (
                    instrumentUpdatedData &&
                    instrumentUpdatedData.availabilityTime &&
                    selectedInstrument?.availabilityTime !==
                      instrumentUpdatedData.availabilityTime
                  ) {
                    updateInstrument({
                      id: instrumentUpdatedData.id,
                      availabilityTime: instrumentUpdatedData.availabilityTime,
                    })
                      .then(() => resolve())
                      .catch((error) => reject(error));
                  } else {
                    reject();
                  }
                }
              );

              const fapUpdatePromise =
                new Promise<AssignedInstrumentsTable_UpdateFapMutation>(
                  (resolve, reject) => {
                    if (
                      instrumentUpdatedData &&
                      selectedInstrument?.fapId !== instrumentUpdatedData.fapId
                    ) {
                      updateFapToCallInstrument({
                        ...instrumentUpdatedData,
                      })
                        .then((response) => resolve(response))
                        .catch((error) => reject(error));
                    } else {
                      reject();
                    }
                  }
                );

              return Promise.all([
                instrumentUpdatePromise,
                fapUpdatePromise,
              ]).then((values) => {
                assignInstrumentsToCall(
                  values[1].updateFapToCallInstrument.instruments
                );
              });
            },
          }}
          options={{
            search: false,
            paging: false,
            headerStyle: { backgroundColor: '#fafafa' },
            headerSelectionProps: {
              slotProps: { input: { 'aria-label': 'Select All Rows' } },
            },
            debounceInterval: 400,
          }}
        />
      </Box>
    </>
  );
};

export default AssignedInstrumentsTable;
