-- Sets up the seeded db with all config required to show user training value to PI.
-- See **Pre visit Training** in features.md for more info
UPDATE settings
SET settings_value = 'underwater_radiation_control'
WHERE settings_id = 'TRAINING_TYPE_FOR_VISIT';

INSERT INTO user_trainings (user_id, training_type, valid_until)
SELECT user_id, 'underwater_radiation_control', '2050-01-03'
FROM users
ON CONFLICT (user_id, training_type) DO UPDATE
SET valid_until = EXCLUDED.valid_until;
