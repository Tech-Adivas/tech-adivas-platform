-- Live sessions, option A: a scheduled class (batch_sessions row) can get a Google Meet link created through the Google Calendar API on the institute's Workspace account,
-- is tied to a course week (module), and its recording (a Drive file) can be attached to the same module as a module video. Additive only (one check constraint is widened).
-- The Meet link is stored in the existing batch_sessions.meeting_url, so the time-windowed one-click Join (lib/online.ts) is unchanged for learners.

ALTER TABLE "batch_sessions" ADD COLUMN IF NOT EXISTS "module_week" integer;            -- the course week this class belongs to (recording lands there); null for classes not tied to a module
ALTER TABLE "batch_sessions" ADD COLUMN IF NOT EXISTS "meet_event_id" text;             -- Google Calendar event id (not a secret), used to update or delete the event and to find the recording
ALTER TABLE "batch_sessions" ADD COLUMN IF NOT EXISTS "meet_code" text;                 -- the meeting code, e.g. abc-defg-hij
ALTER TABLE "batch_sessions" ADD COLUMN IF NOT EXISTS "meet_source" text;               -- calendar | stub: how the link was made (null when pasted by hand)
ALTER TABLE "batch_sessions" ADD COLUMN IF NOT EXISTS "meet_created_by" text REFERENCES "students"("id");
ALTER TABLE "batch_sessions" ADD COLUMN IF NOT EXISTS "meet_created" BIGINT;
CREATE UNIQUE INDEX IF NOT EXISTS "batch_session_meet_event" ON "batch_sessions" ("meet_event_id") WHERE "meet_event_id" IS NOT NULL;

-- Where an attendance mark came from: the trainer, or the learner's own Join click on a Meet class (the trainer can still change it).
ALTER TABLE "attendance" ADD COLUMN IF NOT EXISTS "source" text NOT NULL DEFAULT 'trainer';

-- Recordings: a Drive file attached to a module. Same lifecycle, review and enrolment/week-release rules as other module videos.
ALTER TABLE "module_videos" ADD COLUMN IF NOT EXISTS "session_id" text REFERENCES "batch_sessions"("id");
ALTER TABLE "module_videos" DROP CONSTRAINT IF EXISTS "module_videos_source_check";
ALTER TABLE "module_videos" ADD CONSTRAINT "module_videos_source_check" CHECK("source" IN ('youtube','hosted','external','drive'));
ALTER TABLE "module_videos" DROP CONSTRAINT IF EXISTS "module_videos_drive_ref_check";
ALTER TABLE "module_videos" ADD CONSTRAINT "module_videos_drive_ref_check" CHECK("source" <> 'drive' OR "source_ref" ~ '^[A-Za-z0-9_-]{10,100}$');
CREATE INDEX IF NOT EXISTS "module_videos_session_index" ON "module_videos" ("session_id") WHERE "session_id" IS NOT NULL;
