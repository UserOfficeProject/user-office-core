-- Sets up the seeded db with all config required to show user training value to PI.
-- See **Pre visit Training** in features.md for more info
UPDATE settings
SET settings_value = 'radioactive_spider_safety'
WHERE settings_id = 'TRAINING_TYPE_FOR_VISIT';

INSERT INTO user_trainings (user_id, training_type, valid_until)
SELECT user_id, 'radioactive_spider_safety', '2050-01-03'
FROM users
ON CONFLICT (user_id, training_type) DO UPDATE
SET valid_until = EXCLUDED.valid_until;
