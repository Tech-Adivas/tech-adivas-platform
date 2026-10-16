-- Announcements from a trainer to their batch, or from operations staff to a batch or to every learner (batch_id empty).
-- Removing one is a soft delete, so the audit trail keeps what was said.
CREATE TABLE "announcements" (
	"id" text PRIMARY KEY NOT NULL,
	"batch_id" text REFERENCES "batches"("id"),
	"author_id" text NOT NULL REFERENCES "students"("id"),
	"title" text NOT NULL,
	"body" text NOT NULL,
	"created" BIGINT NOT NULL,
	"removed_at" BIGINT,
	CONSTRAINT "announcement_title_check" CHECK(char_length("title") BETWEEN 3 AND 150),
	CONSTRAINT "announcement_body_check" CHECK(char_length("body") BETWEEN 1 AND 3000)
);
CREATE INDEX "announcement_batch_index" ON "announcements" ("batch_id","created");
