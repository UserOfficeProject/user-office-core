DO
$$
BEGIN
    IF register_patch(
        '0218_DropFapProposalIdFromFapReviewsAndDeleteOrphanedReviews.sql',
        'Thomas Cottee Meldrum',
        'Drop fap_proposal_id column from fap_reviews and delete the orphaned FAP reviews',
        '2026-12-01'
    ) THEN
        BEGIN
            ALTER TABLE fap_reviews DROP COLUMN IF EXISTS fap_proposal_id;

            -- Reviews are kept as long as the proposal remains assigned to
            -- the FAP (e.g. when only the instrument of the assignment
            -- changes). Delete the reviews whose proposal is no longer
            -- assigned to the FAP at all.
            DELETE FROM fap_reviews fr
            WHERE NOT EXISTS (
                SELECT 1
                FROM fap_proposals fp
                WHERE fp.proposal_pk = fr.proposal_pk
                  AND fp.fap_id = fr.fap_id
            );
        END;
    END IF;
END;
$$
LANGUAGE plpgsql;
