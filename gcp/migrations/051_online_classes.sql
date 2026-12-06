-- Online classes (paste-in meeting links): a default link per batch, an optional link per class, a recording link and notes after class, and a log of Join clicks.
ALTER TABLE "batches" ADD COLUMN IF NOT EXISTS "default_meeting_url" text;
ALTER TABLE "batch_sessions" ADD COLUMN IF NOT EXISTS "meeting_url" text;
ALTER TABLE "batch_sessions" ADD COLUMN IF NOT EXISTS "recording_url" text;
ALTER TABLE "batch_sessions" ADD COLUMN IF NOT EXISTS "class_notes" text;
CREATE TABLE IF NOT EXISTS "session_joins" (
	"session_id" text NOT NULL REFERENCES "batch_sessions"("id"),
	"student_id" text NOT NULL REFERENCES "students"("id"),
	"first_joined" BIGINT NOT NULL,
	"last_joined" BIGINT NOT NULL,
	"clicks" BIGINT NOT NULL DEFAULT 1,
	PRIMARY KEY("session_id","student_id")
);
CREATE INDEX IF NOT EXISTS "session_join_student_index" ON "session_joins" ("student_id");
