import { useEffect, useState } from 'react';

import { FapReviewBasisConfig } from 'generated/sdk';
import { useDataApi } from 'hooks/common/useDataApi';

// Only the score-related fields of the fap_review_basis config are needed
// for meeting scoring
export type FapMeetingScoringConfig = Pick<
  FapReviewBasisConfig,
  'nonNumericOptions' | 'minGrade' | 'maxGrade' | 'decimalPoints'
>;

export function useFapMeetingScoringConfig(callId: number) {
  const [loading, setLoading] = useState(true);
  const [scoringConfig, setScoringConfig] = useState<FapMeetingScoringConfig>({
    nonNumericOptions: [],
    minGrade: 0,
    maxGrade: 0,
    decimalPoints: 2,
  });
  const api = useDataApi();

  useEffect(() => {
    let unmounted = false;

    setLoading(true);
    api()
      .getMeetingScoreConfig({ callId })
      .then((data) => {
        if (unmounted) {
          return;
        }

        if (data.fapMeetingScoreConfig) {
          setScoringConfig(data.fapMeetingScoreConfig);
        }
        setLoading(false);
      })
      .catch((error) => {
        if (unmounted) {
          return;
        }

        console.error(
          `Could not fetch fap meeting score config for call ${callId}`,
          error
        );
        setLoading(false);
      });

    return () => {
      unmounted = true;
    };
  }, [api, callId]);

  return { loading, scoringConfig, setScoringConfig } as const;
}
