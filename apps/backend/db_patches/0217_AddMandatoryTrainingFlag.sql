DO
$$
BEGIN
    IF register_patch('0217_AddMandatoryTrainingFlag.sql', 'Zachary Hankin', 'Adds a feature flag for UOC handling mandatory training', '2026-10-15') THEN

    INSERT INTO features(feature_id, description) VALUES ('MANDATORY_TRAINING', 'If UOC handles users mandatory training')
    ON CONFLICT (feature_id) DO NOTHING;

    END IF;
END;
$$
LANGUAGE plpgsql;