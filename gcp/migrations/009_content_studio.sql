-- Content studio: versioned course content with an academic review workflow.
-- The JSON files in content/courses are the BASELINE. A published version here takes precedence; with none, the baseline is used.
CREATE TABLE "course_content_versions" (
	"id" text PRIMARY KEY NOT NULL,
	"course_id" text NOT NULL REFERENCES "courses"("id"),
	"version" BIGINT NOT NULL,
	"status" text NOT NULL DEFAULT 'draft',
	"body" text NOT NULL,
	"change_summary" text NOT NULL DEFAULT '',
	"sources" text NOT NULL DEFAULT '[]',
	"review_note" text NOT NULL DEFAULT '',
	"based_on" text,
	"created_by" text NOT NULL REFERENCES "students"("id"),
	"created" BIGINT NOT NULL,
	"updated" BIGINT NOT NULL,
	"reviewed_by" text REFERENCES "students"("id"),
	"reviewed_at" BIGINT,
	"published_by" text REFERENCES "students"("id"),
	"published_at" BIGINT,
	"review_due" BIGINT,
	UNIQUE("course_id","version"),
	CONSTRAINT "content_status_check" CHECK("status" IN ('draft','under_review','approved','published','scheduled_review','archived')),
	-- Maker-checker, enforced by the database: whoever approved a version cannot be its author.
	CONSTRAINT "content_review_check" CHECK("status" IN ('draft','under_review','archived') OR ("reviewed_by" IS NOT NULL AND "reviewed_by" <> "created_by")),
	CONSTRAINT "content_publish_check" CHECK("status" NOT IN ('published','scheduled_review') OR ("published_by" IS NOT NULL AND "published_at" IS NOT NULL))
);
-- At most one version is live per course (published, or flagged for periodic review while still live).
CREATE UNIQUE INDEX "one_live_version" ON "course_content_versions" ("course_id") WHERE "status" IN ('published','scheduled_review');
-- At most one open piece of work per course, so two people never edit divergent drafts.
CREATE UNIQUE INDEX "one_open_version" ON "course_content_versions" ("course_id") WHERE "status" IN ('draft','under_review','approved');
CREATE INDEX "content_course_index" ON "course_content_versions" ("course_id","version");

-- Staff-uploaded course files (slides, PDFs, worksheets) use the existing private file store.
ALTER TABLE "files" DROP CONSTRAINT "file_context_check";
ALTER TABLE "files" ADD CONSTRAINT "file_context_check" CHECK("context" IN ('assignment_submission','course_asset'));
