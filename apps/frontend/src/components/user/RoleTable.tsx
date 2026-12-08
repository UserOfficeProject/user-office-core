import Button from '@mui/material/Button';
import React, { useState } from 'react';

import { ActionButtonContainer } from 'components/common/ActionButtonContainer';
import MaterialTable from 'components/common/MaterialTable';
import { Role as RoleSDK } from 'generated/sdk';
import { useRolesData } from 'hooks/user/useRolesData';
import { tableIcons } from 'utils/materialIcons';

type RoleTableProps = {
  add: (values: Role[]) => void;
  activeRoles?: Role[];
};

type Role = Omit<RoleSDK, 'tags'>;

const columns = [{ title: 'Role', field: 'title' }];

const RoleTable = ({ add, activeRoles }: RoleTableProps) => {
  const { rolesData, loading } = useRolesData();
  const [selectedRoles, setSelectedRoles] = useState<Role[]>([]);

  const inactiveRoles = rolesData?.filter(
    (role) => !activeRoles?.find((activeRole) => activeRole.id === role.id)
  );

  return (
    <>
      <MaterialTable
        icons={tableIcons}
        title="Add Roles"
        columns={columns}
        data={inactiveRoles as Role[]}
        isLoading={loading}
        onSelectionChange={(data) => setSelectedRoles(data)}
        options={{
          search: true,
          pageSize: 10,
          headerSelectionProps: {
            slotProps: { input: { 'aria-label': 'Select All Rows' } },
          },
          selection: true,
          selectionProps: (rowData: Role) => ({
            slotProps: {
              input: {
                'aria-label': `${rowData.title}-select`,
              },
            },
          }),
        }}
        localization={{
          toolbar: {
            nRowsSelected: (numberOfSelectedRoles) =>
              `${numberOfSelectedRoles} selected`,
          },
        }}
      />
      <ActionButtonContainer>
        <Button
          type="button"
          onClick={() => add(selectedRoles)}
          disabled={selectedRoles.length === 0 || loading}
          data-cy="assign-role-to-user"
        >
          Update
        </Button>
      </ActionButtonContainer>
    </>
  );
};

export default RoleTable;
