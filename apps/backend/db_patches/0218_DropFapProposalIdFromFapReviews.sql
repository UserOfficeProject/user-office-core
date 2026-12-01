DO
$$
BEGIN
    IF register_patch(
        '0218_DropFapProposalIdFromFapReviews.sql',
        'Thomas Cottee Meldrum',
        'Drop fap_proposal_id column from fap_reviews',
        '2026-12-01'
    ) THEN
        BEGIN
            ALTER TABLE fap_reviews DROP COLUMN IF EXISTS fap_proposal_id;
        END;
    END IF;
END;
$$
LANGUAGE plpgsql;
