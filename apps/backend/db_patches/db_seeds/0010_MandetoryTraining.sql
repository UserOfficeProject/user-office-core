-- Mandatory training test data used by the visit e2e tests.
-- Every seeded user holds a valid certificate for the training type a visit
-- requires. Seeds run in filename order, so this includes the users added by
-- earlier seeds (e.g. 0009) but not any added by later ones.
UPDATE settings
SET settings_value = 'underwater_radiation_control'
WHERE settings_id = 'TRAINING_TYPE_FOR_VISIT';

INSERT INTO user_trainings (user_id, training_type, valid_until)
SELECT user_id, 'underwater_radiation_control', '2050-01-03'
FROM users
ON CONFLICT (user_id, training_type) DO UPDATE
SET valid_until = EXCLUDED.valid_until;
