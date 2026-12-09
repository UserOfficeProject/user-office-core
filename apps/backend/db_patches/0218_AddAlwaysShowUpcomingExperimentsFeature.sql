DO
$$
BEGIN
	IF register_patch('0218_AddAlwaysShowUpcomingExperimentsFeature.sql', 'jekabskarklins', 'Add ALWAYS_SHOW_UPCOMING_EXPERIMENTS feature toggle', '2026-12-09') THEN
	BEGIN
      INSERT INTO
        features(feature_id, description)
      VALUES
        ('ALWAYS_SHOW_UPCOMING_EXPERIMENTS', 'Show the upcoming experiments table on the user overview page even when the user has no upcoming experiments.');
    END;
	END IF;
END;
$$
LANGUAGE plpgsql;
