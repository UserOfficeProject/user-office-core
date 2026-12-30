DO
$$
BEGIN
    IF register_patch(
        '0221_AddStatusQuestionnaires.sql',
        'Fredrik Bolmsten',
        'Questionnaires that a role answers for a proposal while it is in a workflow status',
        '2026-12-21'
    ) THEN
        BEGIN
            INSERT INTO template_categories (template_category_id, name)
                VALUES (14, 'Status questionnaire');

            INSERT INTO template_groups (template_group_id, category_id)
                VALUES ('STATUS_QUESTIONNAIRE', 14);

            -- Optional questionnaire template that a picked role answers
            -- while a proposal is in the workflow status
            ALTER TABLE workflow_status_visible_roles
                ADD COLUMN template_id INT
                    REFERENCES templates (template_id) ON DELETE SET NULL;

            -- One shared questionnaire per proposal, workflow status and role
            CREATE TABLE proposal_status_questionnaires (
                proposal_status_questionnaire_id SERIAL PRIMARY KEY,
                proposal_pk INT NOT NULL
                    REFERENCES proposals (proposal_pk) ON DELETE CASCADE,
                workflow_status_id INT NOT NULL
                    REFERENCES workflow_has_statuses (workflow_status_id) ON DELETE CASCADE,
                role_id INT NOT NULL
                    REFERENCES roles (role_id) ON DELETE CASCADE,
                questionary_id INT NOT NULL
                    REFERENCES questionaries (questionary_id) ON DELETE CASCADE,
                submitted BOOLEAN NOT NULL DEFAULT FALSE,
                submitted_by INT REFERENCES users (user_id) ON DELETE SET NULL,
                submitted_at TIMESTAMPTZ,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                UNIQUE (proposal_pk, workflow_status_id, role_id)
            );

            CREATE INDEX idx_psq_questionary_id
                ON proposal_status_questionnaires (questionary_id);
        END;
    END IF;
END;
$$
LANGUAGE plpgsql;
