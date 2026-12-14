import React from 'react';

import MaterialTable from 'components/common/MaterialTable';
import { graphql } from 'gql';
import { CallsFilter } from 'gql/graphql';
import { useFormattedDateTime } from 'hooks/admin/useFormattedDateTime';
import { useQuery } from 'hooks/common/useQuery';
import { tableIcons } from 'utils/materialIcons';

const TemplateCallsListQuery = graphql(`
  query TemplateCallsList_Calls($filter: CallsFilter) {
    calls(filter: $filter) {
      id
      shortCode
      startCall
      endCall
    }
  }
`);

const TemplateCallsList = ({ filter }: { filter: CallsFilter }) => {
  const { data, loading } = useQuery(TemplateCallsListQuery, { filter });
  const { toFormattedDateTime, timezone } = useFormattedDateTime({
    shouldUseTimeZone: true,
  });

  const columns = [
    { title: 'Short Code', field: 'shortCode' },
    { title: `Start Date(${timezone})`, field: 'startCallFormatted' },
    { title: `End Date(${timezone})`, field: 'endCallFormatted' },
  ];

  const calls = (data?.calls ?? []).map((call) => ({
    ...call,
    startCallFormatted: toFormattedDateTime(call.startCall),
    endCallFormatted: toFormattedDateTime(call.endCall),
  }));

  return (
    <MaterialTable
      icons={tableIcons}
      title="Calls"
      columns={columns}
      data={calls}
      isLoading={loading}
    />
  );
};

export default TemplateCallsList;
