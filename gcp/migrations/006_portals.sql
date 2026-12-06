-- Student and trainer portals: holidays, assignment workflow fields, one pending submission per learner, certificate override notes.

-- Institute holiday calendar (Tamil Nadu holidays are configured by staff; nothing is pre-filled with unverified dates). day is YYYY-MM-DD in India time.
CREATE TABLE "holidays" (
	"day" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"created" BIGINT NOT NULL,
	CONSTRAINT "holiday_day_check" CHECK("day" ~ '^\d{4}-\d{2}-\d{2}$')
);

ALTER TABLE "assignments" ADD COLUMN "created_by" text NOT NULL DEFAULT '';
ALTER TABLE "assignments" ADD COLUMN "approved_by" text;
ALTER TABLE "assignments" ADD COLUMN "due" BIGINT NOT NULL DEFAULT 0;
ALTER TABLE "assignments" ADD COLUMN "max_attempts" BIGINT NOT NULL DEFAULT 3;
ALTER TABLE "assignments" ADD CONSTRAINT "assignment_review_check" CHECK("state" IN ('draft','under_review','archived') OR ("approved_by" IS NOT NULL AND "approved_by" <> "created_by"));
ALTER TABLE "assignments" ADD CONSTRAINT "assignment_attempts_check" CHECK("max_attempts" BETWEEN 1 AND 10);

ALTER TABLE "assignment_submissions" ADD COLUMN "late" BIGINT NOT NULL DEFAULT 0;
-- A learner has at most one submission awaiting review per assignment.
CREATE UNIQUE INDEX "one_pending_submission" ON "assignment_submissions" ("assignment_id","student_id") WHERE "status" = 'submitted';

ALTER TABLE "certificates" ADD COLUMN "override_reason" text NOT NULL DEFAULT '';
