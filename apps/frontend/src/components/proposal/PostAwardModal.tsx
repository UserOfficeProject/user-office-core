import DialogContent from '@mui/material/DialogContent';
import Typography from '@mui/material/Typography';
import React, { useEffect, useState } from 'react';

import StyledDialog from 'components/common/StyledDialog';
import UOLoader from 'components/common/UOLoader';
import Questionary from 'components/questionary/Questionary';
import { QuestionaryContext } from 'components/questionary/QuestionaryContext';
import { QuestionaryStep, TemplateGroupId } from 'generated/sdk';
import createCustomEventHandlers from 'models/questionary/createCustomEventHandlers';
import {
  hasPostAwardQuestionary,
  PostAwardProposalWithQuestionary,
} from 'models/questionary/postAward/PostAwardProposalWithQuestionary';
import { PostAwardSubmissionState } from 'models/questionary/postAward/PostAwardSubmissionState';
import {
  Event,
  QuestionarySubmissionModel,
} from 'models/questionary/QuestionarySubmissionState';
import useEventHandlers from 'models/questionary/useEventHandlers';
import useDataApiWithFeedback from 'utils/useDataApiWithFeedback';

export function createPostAwardProposalStub(
  templateId: number,
  questionarySteps: QuestionaryStep[]
): PostAwardProposalWithQuestionary {
  return {
    primaryKey: 0,
    proposalId: '',
    title: 'Post award',
    postAwardQuestionaryId: 0,
    questionary: {
      questionaryId: 0,
      isCompleted: false,
      templateId: templateId,
      created: new Date(),
      steps: questionarySteps,
    },
  };
}

export function PostAwardQuestionary({
  proposal,
  onDone,
  previewMode,
}: {
  proposal: PostAwardProposalWithQuestionary;
  onDone?: () => void;
  previewMode?: boolean;
}) {
  const [initialState] = useState(
    () => new PostAwardSubmissionState(proposal, previewMode)
  );
  const eventHandlers = useEventHandlers(TemplateGroupId.POST_AWARD);
  const customEventHandlers = createCustomEventHandlers(
    (_state: PostAwardSubmissionState, action: Event) => {
      if (action.type === 'ITEM_WITH_QUESTIONARY_SUBMITTED') {
        onDone?.();
      }
    }
  );

  const { state, dispatch } = QuestionarySubmissionModel(initialState, [
    eventHandlers,
    customEventHandlers,
  ]);

  return (
    <QuestionaryContext value={{ state, dispatch }}>
      <Questionary
        title={proposal.title}
        info={proposal.proposalId}
        previewMode={previewMode}
      />
    </QuestionaryContext>
  );
}

type PostAwardModalProps = {
  proposalPk: number | null;
  onClose: () => void;
};

/**
 * Lets a proposer fill in the post award form of an accepted proposal.
 * The post award questionary is created the first time the modal opens.
 */
export default function PostAwardModal({
  proposalPk,
  onClose,
}: PostAwardModalProps) {
  const { api } = useDataApiWithFeedback();
  const [proposal, setProposal] =
    useState<PostAwardProposalWithQuestionary | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setProposal(null);
    setLoadFailed(false);

    if (!proposalPk) {
      return;
    }

    api()
      .createPostAwardQuestionary({ proposalPk })
      .then(({ createPostAwardQuestionary }) => {
        if (cancelled) {
          return;
        }
        if (hasPostAwardQuestionary(createPostAwardQuestionary)) {
          setProposal(createPostAwardQuestionary);
        } else {
          setLoadFailed(true);
        }
      })
      .catch(() => !cancelled && setLoadFailed(true));

    return () => {
      cancelled = true;
    };
  }, [api, proposalPk]);

  return (
    <StyledDialog
      open={!!proposalPk}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      title="Post award"
    >
      <DialogContent data-cy="post-award-modal">
        {loadFailed ? (
          <Typography>The post award form could not be loaded.</Typography>
        ) : proposal ? (
          <PostAwardQuestionary proposal={proposal} onDone={onClose} />
        ) : (
          <UOLoader style={{ marginLeft: '50%', marginTop: '20px' }} />
        )}
      </DialogContent>
    </StyledDialog>
  );
}
