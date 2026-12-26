import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { Formik, Form } from 'formik';
import React from 'react';

import Editor from 'components/common/TinyEditor';
import { GetExperimentQuery } from 'generated/sdk';
import { StyledButtonContainer } from 'styles/StyledComponents';
import useDataApiWithFeedback from 'utils/useDataApiWithFeedback';

type Experiment = GetExperimentQuery['experiment'] | null;
interface ExperimentDetailsTableProps {
  experiment: Experiment;
  onNotesUpdated: (notes: string | null) => void;
  isUserOfficeView: boolean;
}
const ExperimentNotesField = (params: ExperimentDetailsTableProps) => {
  const initialData = {
    notes: params?.experiment?.notes,
  };

  const { api } = useDataApiWithFeedback();

  if (!params.isUserOfficeView) {
    return (
      <div>
        <Typography variant="h6" component="h2" gutterBottom>
          Notes
        </Typography>
        <div
          dangerouslySetInnerHTML={{
            __html: params.experiment?.notes || 'No notes provided',
          }}
        />
      </div>
    );
  }

  return (
    <div>
      <Typography variant="h6" component="h2" gutterBottom>
        Notes
      </Typography>

      <Formik
        initialValues={initialData}
        onSubmit={async (values): Promise<void> => {
          if (params.experiment) {
            // Store an empty editor as NULL rather than ''
            const notes = values.notes?.trim() ? values.notes : null;
            await api({
              toastSuccessMessage: `Notes updated successfully!`,
            }).UpdateExperiment({
              experimentPk: params.experiment.experimentPk,
              notes,
            });
            params.onNotesUpdated(notes);
          }
        }}
      >
        {({ setFieldValue }): React.JSX.Element => (
          <Form>
            <Editor
              id="notesEditor"
              initialValue={params.experiment?.notes ?? ''}
              init={{
                skin: false,
                content_css: false,
                plugins: ['link', 'preview', 'code', 'charmap', 'wordcount'],
                toolbar: 'bold italic',
                branding: false,
              }}
              onEditorChange={(content) => {
                setFieldValue('notes', content);
              }}
            />
            <StyledButtonContainer sx={{ mt: 1 }}>
              <Button type="submit">Save</Button>
            </StyledButtonContainer>
          </Form>
        )}
      </Formik>
    </div>
  );
};

export default ExperimentNotesField;
