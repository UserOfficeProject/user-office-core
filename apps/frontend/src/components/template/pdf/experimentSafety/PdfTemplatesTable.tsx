import { Column } from '@material-table/core';
import Button from '@mui/material/Button';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import Link from '@mui/material/Link';
import React, { useCallback, useState } from 'react';

import StyledDialog from 'components/common/StyledDialog';
import { Template, TemplateGroupId } from 'generated/sdk';

import TemplateCallsList from '../../TemplateCallsList';
import TemplatesTable, { TemplateRowDataType } from '../../TemplatesTable';

function CallsModal(props: { templateId?: number; onClose: () => void }) {
  return (
    <StyledDialog
      open={props.templateId !== undefined}
      onClose={props.onClose}
      fullWidth={true}
      title="Associated Calls"
    >
      <DialogContent dividers>
        <TemplateCallsList
          filter={{
            experimentSafetyPdfTemplateIds: [props.templateId as number],
          }}
        />
      </DialogContent>
      <DialogActions>
        <Button variant="text" onClick={() => props.onClose()}>
          Close
        </Button>
      </DialogActions>
    </StyledDialog>
  );
}
export type PdfTemplateRowDataType = TemplateRowDataType & {
  experimentSafetyPdfCallCount?: number;
};

type PdfTemplatesTableProps = {
  dataProvider: () => Promise<
    Pick<
      Template,
      | 'templateId'
      | 'name'
      | 'description'
      | 'isArchived'
      | 'questionaryCount'
      | 'experimentSafetyPdfCallCount'
    >[]
  >;
};

function PdfTemplatesTable(props: PdfTemplatesTableProps) {
  const [selectedTemplateId, setSelectedTemplateId] = useState<number>();

  // NOTE: Wrapping NumberOfCalls with useCallback to avoid the console warning(https://github.com/material-table-core/core/issues/286)
  const NumberOfCalls = useCallback(
    (rowData: PdfTemplateRowDataType) => (
      <Link
        onClick={() => {
          setSelectedTemplateId(rowData.templateId);
        }}
        style={{ cursor: 'pointer' }}
      >
        {rowData.experimentSafetyPdfCallCount || 0}
      </Link>
    ),
    []
  );

  // NOTE: Keeping the columns inside the component just because it needs NumberOfCalls which is wrapped with callback and uses setSelectedTemplateId.
  const columns: Column<PdfTemplateRowDataType>[] = [
    { title: 'Name', field: 'name' },
    { title: 'Description', field: 'description' },
    {
      title: '# calls',
      field: 'callCount',
      editable: 'never',
      render: NumberOfCalls,
    },
  ];

  return (
    <>
      <TemplatesTable
        columns={columns}
        templateGroup={TemplateGroupId.EXPERIMENT_SAFETY_PDF}
        isRowRemovable={(rowData) => {
          const pdfTemplateRowData = rowData as PdfTemplateRowDataType;

          return pdfTemplateRowData.experimentSafetyPdfCallCount === 0;
        }}
        dataProvider={props.dataProvider}
      />
      <CallsModal
        templateId={selectedTemplateId}
        onClose={() => setSelectedTemplateId(undefined)}
      />
    </>
  );
}

export default PdfTemplatesTable;
