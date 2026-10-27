-- The database user for gcp/scripts/placement-data-check.mjs. Least privilege, short lived.
--   * login only; cannot create anything, cannot inherit other roles, one connection at a time
--   * every session starts READ ONLY with a 15 second statement timeout
--   * SELECT on named COLUMNS only. It cannot read password hashes, resume text, application notes, interview text,
--     notification text, employer contacts or any other free text.
--   * expires by itself: set VALID UNTIL when you run this (psql -v pw=... -v until='2026-10-27 12:00+00')
-- Run as a role that may create roles. Remove with:  DROP OWNED BY placement_check_ro; DROP ROLE placement_check_ro;
BEGIN;
CREATE ROLE placement_check_ro LOGIN PASSWORD :'pw' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT CONNECTION LIMIT 1 VALID UNTIL :'until';
ALTER ROLE placement_check_ro SET default_transaction_read_only = on;
ALTER ROLE placement_check_ro SET statement_timeout = '15s';
GRANT CONNECT ON DATABASE :"dbname" TO placement_check_ro;
GRANT USAGE ON SCHEMA public TO placement_check_ro;
GRANT SELECT (id, email, role, audience, active, created, invited_at, activated_at) ON students TO placement_check_ro;
GRANT SELECT (student_id, expires) ON sessions TO placement_check_ro;
GRANT SELECT (user_id) ON employer_users TO placement_check_ro;
GRANT SELECT (status, public_listing, created) ON employers TO placement_check_ro;
GRANT SELECT (status, created) ON opportunities TO placement_check_ro;
GRANT SELECT (user_id, updated) ON placement_profiles TO placement_check_ro;
GRANT SELECT (user_id, status, created, share_contact) ON job_applications TO placement_check_ro;
GRANT SELECT (user_id, created, verified_by, learner_confirmed_at, voided_at) ON placement_outcomes TO placement_check_ro;
GRANT SELECT (student_id, updated) ON resumes TO placement_check_ro;
GRANT SELECT (user_id, created, expires, revoked_at) ON passport_shares TO placement_check_ro;
GRANT SELECT (user_id, permission) ON user_permissions TO placement_check_ro;
GRANT SELECT (kind, read_at) ON notifications TO placement_check_ro;
GRANT SELECT (action) ON audit TO placement_check_ro;
GRANT SELECT (created) ON interview_sessions TO placement_check_ro;
GRANT SELECT (id) ON interview_turns TO placement_check_ro;
COMMIT;
