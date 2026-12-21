DO
$$
BEGIN
    IF register_patch(
        '0220_AddWorkflowStatusVisibleRoles.sql',
        'Fredrik Bolmsten',
        'Allow restricting which roles can see proposals while they are in a given workflow status',
        '2026-12-21'
    ) THEN
        BEGIN
            -- When a workflow status has no rows here, visibility is unchanged.
            -- When it has rows, only those roles (plus user officers) can see
            -- proposals that are in that workflow status.
            CREATE TABLE workflow_status_visible_roles (
                workflow_status_id INT NOT NULL
                    REFERENCES workflow_has_statuses (workflow_status_id) ON DELETE CASCADE,
                role_id INT NOT NULL
                    REFERENCES roles (role_id) ON DELETE CASCADE,
                PRIMARY KEY (workflow_status_id, role_id)
            );

            CREATE INDEX idx_wsvr_role_id ON workflow_status_visible_roles (role_id);
        END;
    END IF;
END;
$$
LANGUAGE plpgsql;
