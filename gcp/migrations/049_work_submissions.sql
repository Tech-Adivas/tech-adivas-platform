-- Student work: a trainer sets a piece of work (portfolio project, lab or assignment) for a course or one batch; learners submit text, a link or (when virus
-- scanning is on) one file; the trainer scores it with written feedback, or returns it for another attempt. Separate from the retired assignment tables.
CREATE TABLE IF NOT EXISTS "work_items" (
	"id" text PRIMARY KEY NOT NULL,
	"course_id" text NOT NULL REFERENCES "courses"("id"),
	"batch_id" text REFERENCES "batches"("id"),
	"week" BIGINT,
	"title" text NOT NULL,
	"brief" text NOT NULL,
	"kind" text NOT NULL DEFAULT 'project',
	"allow_text" BIGINT NOT NULL DEFAULT 1,
	"allow_link" BIGINT NOT NULL DEFAULT 1,
	"allow_file" BIGINT NOT NULL DEFAULT 0,
	"due" BIGINT NOT NULL DEFAULT 0,
	"max_attempts" BIGINT NOT NULL DEFAULT 2,
	"max_score" BIGINT NOT NULL DEFAULT 100,
	"status" text NOT NULL DEFAULT 'open',
	"created_by" text NOT NULL REFERENCES "students"("id"),
	"created" BIGINT NOT NULL,
	"updated" BIGINT NOT NULL,
	CONSTRAINT "work_kind_check" CHECK("kind" IN ('project','lab','assignment')),
	CONSTRAINT "work_status_check" CHECK("status" IN ('open','closed','archived')),
	CONSTRAINT "work_attempts_check" CHECK("max_attempts" BETWEEN 1 AND 5),
	CONSTRAINT "work_score_check" CHECK("max_score" BETWEEN 1 AND 1000)
);
CREATE INDEX IF NOT EXISTS "work_item_course_index" ON "work_items" ("course_id","status");
CREATE INDEX IF NOT EXISTS "work_item_batch_index" ON "work_items" ("batch_id");

CREATE TABLE IF NOT EXISTS "work_submissions" (
	"id" text PRIMARY KEY NOT NULL,
	"item_id" text NOT NULL REFERENCES "work_items"("id"),
	"student_id" text NOT NULL REFERENCES "students"("id"),
	"attempt" BIGINT NOT NULL,
	"body" text NOT NULL DEFAULT '',
	"link" text NOT NULL DEFAULT '',
	"status" text NOT NULL DEFAULT 'submitted',
	"late" BIGINT NOT NULL DEFAULT 0,
	"score" BIGINT,
	"feedback" text NOT NULL DEFAULT '',
	"reviewed_by" text REFERENCES "students"("id"),
	"reviewed_at" BIGINT,
	"created" BIGINT NOT NULL,
	UNIQUE("item_id","student_id","attempt"),
	CONSTRAINT "work_submission_status_check" CHECK("status" IN ('submitted','reviewed','returned')),
	CONSTRAINT "work_submission_review_check" CHECK("status" = 'submitted' OR ("reviewed_by" IS NOT NULL AND "reviewed_at" IS NOT NULL))
);
-- One piece of work waiting for the trainer at a time per learner (a second tab or a double click cannot add another).
CREATE UNIQUE INDEX IF NOT EXISTS "work_one_pending" ON "work_submissions" ("item_id","student_id") WHERE "status" = 'submitted';
CREATE INDEX IF NOT EXISTS "work_submission_student_index" ON "work_submissions" ("student_id","created");
CREATE INDEX IF NOT EXISTS "work_submission_item_index" ON "work_submissions" ("item_id","status");

ALTER TABLE "files" DROP CONSTRAINT "file_context_check";
ALTER TABLE "files" ADD CONSTRAINT "file_context_check" CHECK("context" IN ('assignment_submission','course_asset','work_submission'));
