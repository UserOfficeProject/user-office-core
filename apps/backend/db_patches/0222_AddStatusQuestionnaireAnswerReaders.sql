DO
$$
BEGIN
    IF register_patch(
        '0222_AddStatusQuestionnaireAnswerReaders.sql',
        'Fredrik Bolmsten',
        'Pick which other roles can read the status questionnaire answers of a role',
        '2026-12-22'
    ) THEN
        BEGIN
            -- Roles, besides user officers and the answering role itself, that
            -- can read the submitted answers of this role's status
            -- questionnaire in this workflow status
            ALTER TABLE workflow_status_visible_roles
                ADD COLUMN answer_reader_role_ids INT[] NOT NULL DEFAULT '{}';
        END;
    END IF;
END;
$$
LANGUAGE plpgsql;
