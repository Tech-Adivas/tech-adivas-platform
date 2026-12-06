-- AI usage records (every call to the AI provider, for budgets and cost monitoring) and practical labs
-- (assignments of kind 'lab' with exercise files, an expected outcome and competencies a trainer verifies).
CREATE TABLE "ai_usage" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text REFERENCES "students"("id"),
	"feature" text NOT NULL,
	"model" text NOT NULL DEFAULT '',
	"input_tokens" BIGINT NOT NULL DEFAULT 0,
	"output_tokens" BIGINT NOT NULL DEFAULT 0,
	"cost_micro_usd" BIGINT,
	"ok" integer NOT NULL DEFAULT 1,
	"created" BIGINT NOT NULL,
	CONSTRAINT "ai_usage_tokens_check" CHECK("input_tokens" >= 0 AND "output_tokens" >= 0)
);
CREATE INDEX "ai_usage_created_index" ON "ai_usage" ("created");
CREATE INDEX "ai_usage_user_index" ON "ai_usage" ("user_id","feature","created");

ALTER TABLE "assignments" ADD COLUMN "kind" text NOT NULL DEFAULT 'assignment';
ALTER TABLE "assignments" ADD CONSTRAINT "assignment_kind_check" CHECK("kind" IN ('assignment','lab'));
ALTER TABLE "assignments" ADD COLUMN "lab_area" text NOT NULL DEFAULT '';
ALTER TABLE "assignments" ADD COLUMN "expected_outcome" text NOT NULL DEFAULT '';
ALTER TABLE "assignments" ADD COLUMN "competencies" text NOT NULL DEFAULT '[]';
ALTER TABLE "assignments" ADD COLUMN "exercise_files" text NOT NULL DEFAULT '[]';

-- A competency a trainer has verified from a learner's accepted work. The evaluator and the time are always recorded.
CREATE TABLE "competency_records" (
	"id" text PRIMARY KEY NOT NULL,
	"student_id" text NOT NULL REFERENCES "students"("id"),
	"course_id" text NOT NULL REFERENCES "courses"("id"),
	"assignment_id" text NOT NULL REFERENCES "assignments"("id"),
	"submission_id" text NOT NULL REFERENCES "assignment_submissions"("id"),
	"competency" text NOT NULL,
	"verified_by" text NOT NULL REFERENCES "students"("id"),
	"verified_at" BIGINT NOT NULL,
	UNIQUE("student_id","assignment_id","competency"),
	CONSTRAINT "competency_length_check" CHECK(char_length("competency") BETWEEN 3 AND 120)
);
CREATE INDEX "competency_student_index" ON "competency_records" ("student_id","course_id");
