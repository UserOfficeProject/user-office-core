import Button from '@mui/material/Button';
import InputLabel from '@mui/material/InputLabel';
import { Formik, Form } from 'formik';
import React from 'react';

import PromptIfDirty from 'components/common/PromptIfDirty';
import Editor from 'components/common/TinyEditor';
import UOLoader from 'components/common/UOLoader';
import { GetExperimentQuery } from 'generated/sdk';
import { StyledButtonContainer } from 'styles/StyledComponents';
import useDataApiWithFeedback from 'utils/useDataApiWithFeedback';

type Experiment = NonNullable<GetExperimentQuery['experiment']>;

type ExperimentNotesFieldProps = {
  experiment: Experiment;
  onNotesUpdated?: (notes: string) => void;
};

const ExperimentNotesField = ({
  experiment,
  onNotesUpdated,
}: ExperimentNotesFieldProps) => {
  const { api } = useDataApiWithFeedback();

  const initialValues = { notes: experiment.notes ?? '' };

  return (
    <Formik
      initialValues={initialValues}
      onSubmit={async (values, { resetForm }): Promise<void> => {
        try {
          const { updateExperiment } = await api({
            toastSuccessMessage: 'Notes updated successfully!',
          }).UpdateExperiment({
            experimentPk: experiment.experimentPk,
            notes: values.notes,
          });

          const savedNotes = updateExperiment.notes ?? '';
          resetForm({ values: { notes: savedNotes } });
          onNotesUpdated?.(savedNotes);
        } catch {
          // Error toast is shown by useDataApiWithFeedback; keep edits in place.
        }
      }}
    >
      {({ isSubmitting, dirty, setFieldValue }) => (
        <Form>
          <PromptIfDirty />
          <InputLabel htmlFor="experiment-notes" shrink margin="dense">
            Notes
          </InputLabel>
          <Editor
            id="experiment-notes"
            initialValue={initialValues.notes}
            init={{
              skin: false,
              content_css: false,
              plugins: ['link', 'preview', 'code', 'charmap', 'wordcount'],
              toolbar: 'bold italic',
              branding: false,
            }}
            onEditorChange={(content, editor) => {
              const isStartContentDifferentThanCurrent =
                editor.startContent !== editor.contentDocument.body.innerHTML;

              if (isStartContentDifferentThanCurrent || editor.isDirty()) {
                setFieldValue('notes', content);
              }
            }}
            disabled={isSubmitting}
          />
          <StyledButtonContainer>
            {isSubmitting && <UOLoader size={14} />}
            <Button
              type="submit"
              disabled={isSubmitting || !dirty}
              data-cy="save-experiment-notes"
            >
              Save
            </Button>
          </StyledButtonContainer>
        </Form>
      )}
    </Formik>
  );
};

export default ExperimentNotesField;
