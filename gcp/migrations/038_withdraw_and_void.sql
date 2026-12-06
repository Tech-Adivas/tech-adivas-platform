-- Corrections without losing history.
-- 1. A proposer may withdraw their own pending fee proposal. A withdrawn proposal has no decider, only the time it was withdrawn.
ALTER TABLE fee_proposals DROP CONSTRAINT IF EXISTS proposal_status_check;
ALTER TABLE fee_proposals ADD CONSTRAINT proposal_status_check CHECK(status IN ('pending','approved','rejected','withdrawn'));
ALTER TABLE fee_proposals DROP CONSTRAINT IF EXISTS proposal_decision_check;
ALTER TABLE fee_proposals ADD CONSTRAINT proposal_decision_check CHECK(
  (status = 'pending' AND decided_by IS NULL)
  OR (status = 'withdrawn' AND decided_by IS NULL AND decided_at IS NOT NULL)
  OR (status IN ('approved','rejected') AND decided_by IS NOT NULL AND decided_at IS NOT NULL AND decided_by <> proposed_by));

-- 2. Staff may void a placement record that has not been verified. The row is kept with who voided it and why.
ALTER TABLE placement_outcomes ADD COLUMN IF NOT EXISTS voided_at BIGINT;
ALTER TABLE placement_outcomes ADD COLUMN IF NOT EXISTS voided_by text REFERENCES students(id);
ALTER TABLE placement_outcomes ADD COLUMN IF NOT EXISTS void_reason text NOT NULL DEFAULT '';
ALTER TABLE placement_outcomes DROP CONSTRAINT IF EXISTS outcome_void_check;
ALTER TABLE placement_outcomes ADD CONSTRAINT outcome_void_check CHECK(voided_at IS NULL OR (voided_by IS NOT NULL AND verified_by IS NULL AND length(void_reason) >= 5));
-- A voided record no longer blocks recording the corrected placement.
ALTER TABLE placement_outcomes DROP CONSTRAINT IF EXISTS placement_outcomes_user_id_employer_id_role_title_start_dat_key;
CREATE UNIQUE INDEX IF NOT EXISTS placement_outcome_unique_live ON placement_outcomes(user_id,employer_id,role_title,start_date) WHERE voided_at IS NULL;
