DO
$$
BEGIN
	IF register_patch('AddMeetingScore.sql', 'TCMeldrum', 'Add meeting score column to FapMeeting table', '2026-09-23') THEN
	BEGIN

        ALTER TABLE fap_meeting_decisions
            ADD COLUMN IF NOT EXISTS meeting_score varchar(255);

        -- Existing meeting decisions keep meeting_score = NULL (the previous
        -- flow had no score). Instruments already submitted keep their
        -- frozen ranks; any (re-)submission requires a meeting score for
        -- every proposal before it succeeds.

    END;
	END IF;
END;
$$
LANGUAGE plpgsql;