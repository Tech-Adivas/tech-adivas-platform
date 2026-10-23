-- The web application connects as the limited role "adivas_app", which was granted table privileges only (gcp/DEPLOYMENT.md). Migration 041 gave the audit table a
-- counter ("seq" bigserial), and nothing granted that counter to adivas_app, so every audit write from the application failed with
-- "permission denied for sequence audit_seq_seq": MFA sign-in, fee decisions, studio changes, attendance, invites and other audited actions returned an error.
-- This migration runs as the table owner (adivas_migrator, which owns the sequence), so it can grant it. Where the role does not exist (a local or test
-- database that runs as one user) it does nothing.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'adivas_app') THEN
    EXECUTE 'GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO adivas_app';
    -- Counters created by future migrations are granted automatically.
    EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO adivas_app', current_user);
  END IF;
END $$;
