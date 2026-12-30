DO
$$
BEGIN
    IF register_patch(
        '0223_AddStatusQuestionnaireName.sql',
        'Fredrik Bolmsten',
        'Name the review a role does in a workflow status',
        '2026-12-22'
    ) THEN
        BEGIN
            -- Name of the review, e.g. "Bio review". Without one, it is shown
            -- by its role and status
            ALTER TABLE workflow_status_visible_roles
                ADD COLUMN questionnaire_name VARCHAR(100);
        END;
    END IF;
END;
$$
LANGUAGE plpgsql;
