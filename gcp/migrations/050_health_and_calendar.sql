-- Scheduled-job heartbeats (so a stopped notification job is noticed) and private calendar-feed tokens (stored only as a hash).
CREATE TABLE IF NOT EXISTS "job_heartbeats" (
	"name" text PRIMARY KEY NOT NULL,
	"last_run" BIGINT NOT NULL,
	"ok" BIGINT NOT NULL DEFAULT 1,
	"detail" text NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS "calendar_tokens" (
	"student_id" text PRIMARY KEY NOT NULL REFERENCES "students"("id"),
	"token_hash" text NOT NULL UNIQUE,
	"created" BIGINT NOT NULL
);
