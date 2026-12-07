import Button from '@mui/material/Button';
import InputLabel from '@mui/material/InputLabel';
import { Formik, Form } from 'formik';
import React from 'react';

import Editor from 'components/common/TinyEditor';
import { GetExperimentQuery } from 'generated/sdk';
import { StyledButtonContainer } from 'styles/StyledComponents';
import useDataApiWithFeedback from 'utils/useDataApiWithFeedback';
import withConfirm, { WithConfirmProps } from 'utils/withConfirm';

type Experiment = GetExperimentQuery['experiment'] | null;
interface ExperimentDetailsTableProps extends WithConfirmProps {
  experiment: Experiment;
}
export const ExperimentNotesField = (params: ExperimentDetailsTableProps) => {
  const initialData = {
    notes: params?.experiment?.notes,
  };

  const { api } = useDataApiWithFeedback();
  //const { api, isExecutingCall } = useDataApiWithFeedback();

  return (
    <div>
      <InputLabel shrink margin="dense">
        notes
      </InputLabel>

      <Formik
        initialValues={initialData}
        onSubmit={async (values): Promise<void> => {
          console.log('submitted');
          if (params.experiment && values.notes) {
            await api({
              toastSuccessMessage: `Notes updated successfully!`,
            }).UpdateExperiment({
              experimentPk: params.experiment.experimentPk,
              notes: values.notes,
            });
          }
        }}
      >
        {({ setFieldValue }): React.JSX.Element => (
          //{({ isSubmitting, setFieldValue, values }): JSX.Element => (
          <Form>
            <Editor
              id="commentForManagement"
              initialValue={params.experiment?.notes ?? ''}
              init={{
                skin: false,
                content_css: false,
                plugins: ['link', 'preview', 'code', 'charmap', 'wordcount'],
                toolbar: 'bold italic',
                branding: false,
              }}
              onEditorChange={(content, editor) => {
                if (editor.isDirty()) {
                  setFieldValue('notes', content);
                }
              }}
              // disabled={shouldDisableForm(isSubmitting)}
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

export default withConfirm(ExperimentNotesField);
