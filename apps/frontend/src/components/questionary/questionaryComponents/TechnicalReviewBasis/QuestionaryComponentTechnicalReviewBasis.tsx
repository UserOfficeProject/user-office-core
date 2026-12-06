import Box from '@mui/material/Box';
import CssBaseline from '@mui/material/CssBaseline';
import Grid from '@mui/material/Grid';
import InputLabel from '@mui/material/InputLabel';
import { useTheme } from '@mui/material/styles';
import { Field } from 'formik';
import React, { ChangeEvent, useContext, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  FileUploadComponent,
  FileIdWithCaptionAndFigure,
} from 'components/common/FileUploadComponent';
import Select from 'components/common/FormikUISelect';
import TextField from 'components/common/FormikUITextField';
import Editor from 'components/common/TinyEditor';
import { BasicComponentProps } from 'components/proposal/IBasicComponentProps';
import {
  createMissingContextErrorMessage,
  QuestionaryContext,
} from 'components/questionary/QuestionaryContext';
import { TechnicalReviewContextType } from 'components/review/TechnicalReviewQuestionary';
import { TechnicalReviewStatus, UserRole } from 'generated/sdk';
import { useCheckAccess } from 'hooks/common/useCheckAccess';
import { SubmitActionDependencyContainer } from 'hooks/questionary/useSubmitActions';
import { TechnicalReviewSubmissionState } from 'models/questionary/technicalReview/TechnicalReviewSubmissionState';
import { Option } from 'utils/utilTypes';

function QuestionaryComponentTechnicalReviewBasis(props: BasicComponentProps) {
  const {
    answer: {
      question: { id },
    },
    formikProps,
  } = props;
  const { t } = useTranslation();
  const theme = useTheme();
  const { state, dispatch } = useContext(
    QuestionaryContext
  ) as TechnicalReviewContextType;

  const isUserOfficer = useCheckAccess([UserRole.USER_OFFICER]);
  const isInstrumentScientist = useCheckAccess([UserRole.INSTRUMENT_SCIENTIST]);
  const isInternalReviewer = useCheckAccess([UserRole.INTERNAL_REVIEWER]);

  const fapSecOrChairCanEdit = state?.fapChairOrSecCanEdit;

  const [localStatus, setLocalStatus] = useState(
    state?.technicalReview.status || ''
  );

  const [localTimeAllocation, setLocalTimeAllocation] = useState(
    typeof state?.technicalReview.timeAllocation === 'number'
      ? state?.technicalReview.timeAllocation
      : ''
  );

  const [localComment, setLocalComment] = useState(
    state?.technicalReview.comment || ''
  );

  const [localPublicComment, setLocalPublicComment] = useState(
    state?.technicalReview.publicComment || ''
  );

  const [, setLocalFileList] = useState<FileIdWithCaptionAndFigure[]>([]);

  useEffect(() => {
    if (state?.technicalReview.files) {
      setLocalFileList(JSON.parse(state?.technicalReview.files));
    }
  }, [state?.technicalReview.files]);

  useEffect(() => {
    setLocalStatus(state?.technicalReview.status || '');
  }, [state]);

  useEffect(() => {
    setLocalTimeAllocation(
      typeof state?.technicalReview.timeAllocation === 'number'
        ? state?.technicalReview.timeAllocation
        : ''
    );
  }, [state]);

  const statusOptions: Option[] = [
    { text: 'Feasible', value: TechnicalReviewStatus.FEASIBLE },
    {
      text: 'Partially feasible',
      value: TechnicalReviewStatus.PARTIALLY_FEASIBLE,
    },
    {
      text: 'Unfeasible',
      value: TechnicalReviewStatus.UNFEASIBLE,
    },
  ];

  const shouldDisableForm =
    (state?.technicalReview.submitted &&
      !(isUserOfficer || fapSecOrChairCanEdit)) ||
    isInternalReviewer;

  if (!state || !dispatch) {
    throw new Error(createMissingContextErrorMessage());
  }

  const statusFieldId = `${id}.status`;
  const timeAllocationFieldId = `${id}.timeAllocation`;

  return (
    <>
      <div>
        <Box sx={{ margin: theme.spacing(2, 0) }}>
          <CssBaseline />
          <Grid container spacing={2}>
            <Grid
              size={{
                sm: 6,
                xs: 12,
              }}
            >
              <Field
                name={statusFieldId}
                value={localStatus}
                options={statusOptions}
                component={Select}
                required
                inputLabel={{ htmlFor: 'status', required: true }}
                label="Status"
                data-cy="technical-review-status"
                disabled={fapSecOrChairCanEdit}
                formControl={{ margin: 'normal' }}
                onChange={(event: ChangeEvent<HTMLInputElement>) => {
                  dispatch({
                    type: 'ITEM_WITH_QUESTIONARY_MODIFIED',
                    itemWithQuestionary: {
                      status: event?.target.value,
                    },
                  });
                }}
              />
            </Grid>
            <Grid
              size={{
                sm: 6,
                xs: 12,
              }}
            >
              <Field
                name={timeAllocationFieldId}
                value={localTimeAllocation}
                label={`Time allocation(${state?.technicalReview?.proposal?.call?.allocationTimeUnit}s)`}
                id="time-allocation-input"
                type="number"
                data-cy="timeAllocation"
                disabled={fapSecOrChairCanEdit || shouldDisableForm}
                component={TextField}
                required
                autoComplete="off"
                onChange={(event: ChangeEvent<HTMLInputElement>) => {
                  dispatch({
                    type: 'ITEM_WITH_QUESTIONARY_MODIFIED',
                    itemWithQuestionary: {
                      timeAllocation: +event.target.value,
                    },
                  });
                }}
              />
            </Grid>
            <Grid size={12}>
              <InputLabel
                htmlFor="publicComment"
                margin="dense"
                sx={{ fontWeight: 'bold', color: 'text.primary' }}
              >
                {`Comments to be seen by the ${t('fap')}`}
              </InputLabel>
              <Editor
                id="publicComment"
                initialValue={state?.technicalReview.publicComment || ''}
                value={localPublicComment}
                init={{
                  skin: false,
                  content_css: false,
                  plugins: ['link', 'preview', 'code', 'charmap', 'wordcount'],
                  toolbar: 'bold italic',
                  branding: false,
                }}
                onEditorChange={(content, editor) => {
                  const isStartContentDifferentThanCurrent =
                    editor.startContent !==
                    editor.contentDocument.body.innerHTML;

                  if (isStartContentDifferentThanCurrent || editor.isDirty()) {
                    setLocalPublicComment(content);
                  }
                }}
                onBlur={() =>
                  dispatch({
                    type: 'ITEM_WITH_QUESTIONARY_MODIFIED',
                    itemWithQuestionary: {
                      publicComment: localPublicComment,
                    },
                  })
                }
                disabled={shouldDisableForm}
              />
            </Grid>
            {(isUserOfficer ||
              isInstrumentScientist ||
              fapSecOrChairCanEdit) && (
              <Grid size={12}>
                <InputLabel
                  htmlFor="comment"
                  margin="dense"
                  sx={{ fontWeight: 'bold', color: 'text.primary' }}
                >
                  Internal comment - To only be seen by other technical
                  reviewers
                </InputLabel>
                {/* NOTE: We are using Editor directly instead of FormikUICustomEditor with Formik Field component.
                    This is because FormikUICustomEditor is not updated properly when we set form field onEditorChange.
                    It works when we use onBlur on Editor but it is problematic to test that with Cypress,
                    because for some reason it is not firing the onBlur event and form is not updated.
                */}
                <Editor
                  id="comment"
                  initialValue={state?.technicalReview.comment || ''}
                  value={localComment}
                  init={{
                    skin: false,
                    content_css: false,
                    plugins: [
                      'link',
                      'preview',
                      'code',
                      'charmap',
                      'wordcount',
                    ],
                    toolbar: 'bold italic',
                    branding: false,
                  }}
                  onEditorChange={(content, editor) => {
                    const isStartContentDifferentThanCurrent =
                      editor.startContent !==
                      editor.contentDocument.body.innerHTML;

                    if (
                      isStartContentDifferentThanCurrent ||
                      editor.isDirty()
                    ) {
                      setLocalComment(content);
                    }
                  }}
                  onBlur={() =>
                    dispatch({
                      type: 'ITEM_WITH_QUESTIONARY_MODIFIED',
                      itemWithQuestionary: {
                        comment: localComment,
                      },
                    })
                  }
                  disabled={shouldDisableForm}
                />
              </Grid>
            )}
            {(isUserOfficer ||
              isInstrumentScientist ||
              fapSecOrChairCanEdit) && (
              <Grid size={12}>
                <InputLabel
                  htmlFor="comment"
                  margin="dense"
                  sx={{ fontWeight: 'bold', color: 'text.primary' }}
                >
                  Internal documents - To only be seen by other technical
                  reviewers
                </InputLabel>
                <FileUploadComponent
                  maxFiles={5}
                  fileType={'.pdf'}
                  pdfPageLimit={0}
                  omitFromPdf={false}
                  onChange={(
                    fileMetaDataList: FileIdWithCaptionAndFigure[]
                  ) => {
                    const newStateValue = fileMetaDataList.map((file) => ({
                      ...file,
                    }));
                    setLocalFileList(newStateValue);
                    formikProps.setFieldValue('pdfUpload', newStateValue);
                    dispatch({
                      type: 'ITEM_WITH_QUESTIONARY_MODIFIED',
                      itemWithQuestionary: {
                        files: JSON.stringify(newStateValue),
                      },
                    });
                  }}
                  value={
                    state?.technicalReview.files
                      ? JSON.parse(state?.technicalReview.files) || []
                      : []
                  }
                />
              </Grid>
            )}
          </Grid>
        </Box>
      </div>
    </>
  );
}

const technicalReviewBasisPreSubmit =
  () =>
  async ({ api, state }: SubmitActionDependencyContainer) => {
    const submissionState = state as TechnicalReviewSubmissionState;
    const technicalReview = submissionState.technicalReview;
    const {
      id,
      status,
      comment,
      publicComment,
      submitted,
      questionaryId,
      timeAllocation,
      files,
      proposalPk,
      instrumentId,
    } = technicalReview;

    const returnValue = state.questionary.questionaryId;

    if (id > 0) {
      await api.addTechnicalReview({
        proposalPk: proposalPk,
        timeAllocation: +(timeAllocation || 0),
        comment: comment,
        publicComment: publicComment,
        status: status,
        submitted: submitted,
        reviewerId: submissionState.reviewerId,
        files: files,
        instrumentId: instrumentId,
        questionaryId: questionaryId,
      });
    }

    return returnValue;
  };

export {
  technicalReviewBasisPreSubmit,
  QuestionaryComponentTechnicalReviewBasis,
};
