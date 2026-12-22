import { useEffect, useState } from 'react';

import { useDataApi } from 'hooks/common/useDataApi';

/**
 * Whether the proposal has status reviews the current role can do, read or
 * follow, so the proposal view knows to show the tab for them.
 */
export function useHasStatusQuestionnaires(proposalPk?: number | null) {
  const api = useDataApi();
  const [hasStatusQuestionnaires, setHasStatusQuestionnaires] = useState(false);

  useEffect(() => {
    let unmounted = false;
    if (!proposalPk) {
      setHasStatusQuestionnaires(false);

      return;
    }

    api()
      .getProposalStatusQuestionnaires({ primaryKey: proposalPk })
      .then(({ proposal }) => {
        if (unmounted) {
          return;
        }
        setHasStatusQuestionnaires(
          !!proposal?.statusQuestionnaireTemplateId ||
            !!proposal?.statusReviews.length ||
            !!proposal?.statusQuestionnaires.length
        );
      })
      .catch(() => {
        if (!unmounted) {
          setHasStatusQuestionnaires(false);
        }
      });

    return () => {
      unmounted = true;
    };
  }, [api, proposalPk]);

  return hasStatusQuestionnaires;
}
