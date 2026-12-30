import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { useCallback, useContext, useEffect, useState } from 'react';

import UOLoader from 'components/common/UOLoader';
import QuestionaryDetails from 'components/questionary/QuestionaryDetails';
import { UserContext } from 'context/UserContextProvider';
import {
  GetProposalStatusQuestionnairesQuery,
  ProposalStatusQuestionnaireFragment,
} from 'generated/sdk';
import { useFormattedDateTime } from 'hooks/admin/useFormattedDateTime';
import { StatusQuestionnaireWithQuestionary } from 'models/questionary/statusQuestionnaire/StatusQuestionnaireWithQuestionary';
import useDataApiWithFeedback from 'utils/useDataApiWithFeedback';

import StatusQuestionnaireContainer from './StatusQuestionnaireContainer';
import StatusReviewProgress from './StatusReviewProgress';

type ProposalStatusQuestionnairesProps = {
  proposalPk: number;
};

/**
 * The reviews set on the proposal's workflow statuses: how far the ones in
 * the current status have got, the one your role does, and the answers you
 * can read.
 */
const ProposalStatusQuestionnaires = ({
  proposalPk,
}: ProposalStatusQuestionnairesProps) => {
  const { api, isExecutingCall } = useDataApiWithFeedback();
  const { currentRoleId } = useContext(UserContext);
  const { toFormattedDateTime } = useFormattedDateTime({
    shouldUseTimeZone: true,
  });
  const [loading, setLoading] = useState(true);
  const [templateId, setTemplateId] = useState<number | null>(null);
  const [nameToAnswer, setNameToAnswer] = useState<string | null>(null);
  const [questionnaires, setQuestionnaires] = useState<
    ProposalStatusQuestionnaireFragment[]
  >([]);
  const [editing, setEditing] =
    useState<StatusQuestionnaireWithQuestionary | null>(null);
  const [reviews, setReviews] = useState<
    NonNullable<
      GetProposalStatusQuestionnairesQuery['proposal']
    >['statusReviews']
  >([]);
  const [answeredInCurrentStatus, setAnsweredInCurrentStatus] = useState(false);

  const load = useCallback(async () => {
    const { proposal } = await api().getProposalStatusQuestionnaires({
      primaryKey: proposalPk,
    });
    setTemplateId(proposal?.statusQuestionnaireTemplateId ?? null);
    setNameToAnswer(proposal?.statusQuestionnaireName ?? null);
    setReviews(proposal?.statusReviews ?? []);
    setQuestionnaires(proposal?.statusQuestionnaires ?? []);
    // The list can also hold other roles' answers your role may read
    setAnsweredInCurrentStatus(
      !!proposal?.statusQuestionnaires.some(
        (q) =>
          q.workflowStatusId === proposal.workflowStatusId &&
          q.roleId === currentRoleId
      )
    );

    const editable = proposal?.statusQuestionnaires.find((q) => q.canEdit);
    if (editable) {
      const { proposalStatusQuestionnaire } =
        await api().getProposalStatusQuestionnaire({ id: editable.id });
      setEditing(proposalStatusQuestionnaire);
    } else {
      setEditing(null);
    }
    setLoading(false);
  }, [api, proposalPk, currentRoleId]);

  useEffect(() => {
    load();
  }, [load]);

  const start = async () => {
    const { startProposalStatusQuestionnaire } =
      await api().startProposalStatusQuestionnaire({ proposalPk });
    await load();
    if (startProposalStatusQuestionnaire.canEdit) {
      setEditing(startProposalStatusQuestionnaire);
    }
  };

  if (loading) {
    return <UOLoader style={{ marginLeft: '50%', marginTop: '20px' }} />;
  }

  const readable = questionnaires.filter((q) => q.id !== editing?.id);
  const canStart = !!templateId && !editing && !answeredInCurrentStatus;

  return (
    <Stack spacing={2} data-cy="proposal-status-questionnaires">
      {reviews.length > 0 && <StatusReviewProgress reviews={reviews} />}
      {canStart && (
        <Alert
          severity="info"
          action={
            <Button
              variant="contained"
              onClick={start}
              disabled={isExecutingCall}
              data-cy="start-status-questionnaire"
            >
              Answer
            </Button>
          }
        >
          {nameToAnswer
            ? `Your role has a review to do for this proposal in its current status: ${nameToAnswer}.`
            : 'Your role has a review to do for this proposal in its current status.'}
        </Alert>
      )}
      {editing && (
        <Box>
          <StatusQuestionnaireContainer
            key={editing.id}
            statusQuestionnaire={editing}
            onSubmitted={() => load()}
          />
        </Box>
      )}
      {readable.length > 0 && (
        <Box>
          <Typography variant="h6" gutterBottom>
            Answers
          </Typography>
          {readable.map((q) => (
            <Accordion key={q.id} data-cy="status-questionnaire-answer">
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Stack
                  direction="row"
                  spacing={2}
                  sx={{ alignItems: 'center' }}
                >
                  <Box>
                    <Typography>
                      {q.name || `${q.roleTitle} · ${q.statusName}`}
                    </Typography>
                    {q.name && (
                      <Typography variant="body2" color="textSecondary">
                        {q.roleTitle} · {q.statusName}
                      </Typography>
                    )}
                  </Box>
                  <Chip
                    size="small"
                    color={q.submitted ? 'success' : 'default'}
                    label={
                      q.submitted
                        ? `Submitted ${q.submittedAt ? toFormattedDateTime(q.submittedAt) : ''}`
                        : 'Draft'
                    }
                  />
                  {q.submitted && q.submittedByName && (
                    <Typography
                      variant="body2"
                      color="textSecondary"
                      data-cy="status-questionnaire-submitted-by"
                    >
                      by {q.submittedByName}
                    </Typography>
                  )}
                </Stack>
              </AccordionSummary>
              <AccordionDetails>
                <QuestionaryDetails questionaryId={q.questionaryId} />
              </AccordionDetails>
            </Accordion>
          ))}
        </Box>
      )}
      {!canStart &&
        !editing &&
        readable.length === 0 &&
        reviews.length === 0 && (
          <Typography color="textSecondary">
            No reviews for this proposal.
          </Typography>
        )}
    </Stack>
  );
};

export default ProposalStatusQuestionnaires;
