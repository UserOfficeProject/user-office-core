DO
$$
BEGIN
    IF register_patch(
        '0218_RenameFeasibilityReviewsEventsToFeasibilityOutcome.sql',
        'Jekabs Karklins',
        'Rename all feasibility reviews feasible and unfeasible events to feasibility outcome events',
        '2026-12-11'
    ) THEN
        UPDATE workflow_status_connection_has_events
        SET status_changing_event = 'PROPOSAL_FEASIBILITY_OUTCOME_FEASIBLE'
        WHERE status_changing_event = 'PROPOSAL_ALL_FEASIBILITY_REVIEWS_FEASIBLE';

        UPDATE workflow_status_connection_has_events
        SET status_changing_event = 'PROPOSAL_FEASIBILITY_OUTCOME_UNFEASIBLE'
        WHERE status_changing_event = 'PROPOSAL_ALL_FEASIBILITY_REVIEWS_UNFEASIBLE';
    END IF;
END;
$$
LANGUAGE plpgsql;
