-- Quiz assignments: an approved, published quiz is given to a batch by that batch's trainer, with a window and an optional "after week N" gate.
-- Authoring (questions, pool, pass mark, attempts) stays with the academic team; the trainer decides who gets it and when.
CREATE TABLE "quiz_assignments" (
	"id" text PRIMARY KEY NOT NULL,
	"quiz_id" text NOT NULL REFERENCES "quizzes"("id"),
	"batch_id" text NOT NULL REFERENCES "batches"("id"),
	"opens" BIGINT NOT NULL DEFAULT 0,
	"closes" BIGINT NOT NULL DEFAULT 0,
	"after_week" BIGINT NOT NULL DEFAULT 0,
	"status" text NOT NULL DEFAULT 'active',
	"assigned_by" text NOT NULL REFERENCES "students"("id"),
	"created" BIGINT NOT NULL,
	"cancelled_at" BIGINT,
	CONSTRAINT "assignment_status_check" CHECK("status" IN ('active','cancelled')),
	CONSTRAINT "assignment_window_check" CHECK("opens" = 0 OR "closes" = 0 OR "closes" > "opens"),
	CONSTRAINT "assignment_week_check" CHECK("after_week" >= 0)
);
-- A quiz is assigned to a batch at most once at a time.
CREATE UNIQUE INDEX "one_active_assignment" ON "quiz_assignments" ("quiz_id","batch_id") WHERE "status" = 'active';
CREATE INDEX "assignment_batch_index" ON "quiz_assignments" ("batch_id","status");

-- An attempt remembers which assignment it came from and when that window closes, so releasing results follows the batch's own deadline.
ALTER TABLE "quiz_attempts" ADD COLUMN "assignment_id" text REFERENCES "quiz_assignments"("id");
ALTER TABLE "quiz_attempts" ADD COLUMN "window_closes" BIGINT NOT NULL DEFAULT 0;
