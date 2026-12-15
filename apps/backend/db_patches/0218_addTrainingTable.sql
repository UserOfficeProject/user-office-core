DO
$$
BEGIN
    IF register_patch('0218_addTrainingTable.sql', 'Zachary Hankin', 'Adds table of mandatory training', '2026-12-15') THEN
        BEGIN
            CREATE TABLE IF NOT EXISTS user_trainings (
                user_id INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
                training_type VARCHAR(100) NOT NULL,
                valid_until DATE NOT NULL,
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                PRIMARY KEY (user_id, training_type)
            );

            CREATE TRIGGER set_timestamp
            BEFORE UPDATE ON user_trainings
            FOR EACH ROW
            EXECUTE PROCEDURE trigger_set_timestamp();

            INSERT INTO settings (settings_id, settings_value, description)
            VALUES ('TRAINING_TYPE_FOR_VISIT', '', 'Mandatory training type a user needs to be valid for a visit')
            ON CONFLICT DO NOTHING;
        END;
    END IF;
END;
$$
LANGUAGE plpgsql;
