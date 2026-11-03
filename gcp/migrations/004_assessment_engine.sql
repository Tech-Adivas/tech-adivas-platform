-- Dynamic assessment engine: normalised question bank, quizzes with pools, server-authoritative attempts.
-- Additive: the earlier JSON-based "assessments"/"submissions" tables are untouched and keep working.

-- Permissions are code-level (lib/rbac.ts); trainers are scoped to courses through the existing "teaching" table.

CREATE TABLE "questions" (
	"id" text PRIMARY KEY NOT NULL,
	"course_id" text NOT NULL REFERENCES "courses"("id"),
	"week" BIGINT NOT NULL,
	"module_ref" text NOT NULL DEFAULT '',
	"outcome" text NOT NULL DEFAULT '',
	"skill" text NOT NULL,
	"tier" text NOT NULL,
	"type" text NOT NULL,
	"difficulty" BIGINT NOT NULL,
	"marks" BIGINT NOT NULL,
	"body" text NOT NULL,
	"diagram" text,
	"source" text NOT NULL DEFAULT 'authored',
	"review_status" text NOT NULL DEFAULT 'draft',
	"supersedes" text REFERENCES "questions"("id"),
	"created_by" text NOT NULL,
	"reviewed_by" text,
	"reviewed_at" BIGINT,
	"created" BIGINT NOT NULL,
	CONSTRAINT "question_tier_check" CHECK("tier" IN ('school','college','professional')),
	CONSTRAINT "question_type_check" CHECK("type" IN ('mcq','multi','sequence','match')),
	CONSTRAINT "question_difficulty_check" CHECK("difficulty" BETWEEN 1 AND 3),
	CONSTRAINT "question_marks_check" CHECK("marks" BETWEEN 1 AND 10),
	CONSTRAINT "question_status_check" CHECK("review_status" IN ('draft','under_review','approved','published','archived')),
	CONSTRAINT "question_source_check" CHECK("source" IN ('authored','ai_assisted_draft')),
	-- Maker-checker: a question cannot be approved or published by its own author.
	CONSTRAINT "question_review_check" CHECK("review_status" IN ('draft','under_review','archived') OR ("reviewed_by" IS NOT NULL AND "reviewed_by" <> "created_by"))
);
CREATE INDEX "question_course_status_index" ON "questions" ("course_id","review_status","week");

-- Answer keys are kept apart from question text so that no learner-facing query can select them by accident.
CREATE TABLE "question_keys" (
	"question_id" text PRIMARY KEY NOT NULL REFERENCES "questions"("id"),
	"answer" text NOT NULL
);

CREATE TABLE "quizzes" (
	"id" text PRIMARY KEY NOT NULL,
	"course_id" text NOT NULL REFERENCES "courses"("id"),
	"title" text NOT NULL,
	"kind" text NOT NULL,
	"week" BIGINT NOT NULL DEFAULT 0,
	"tier" text,
	"duration_minutes" BIGINT NOT NULL,
	"pass_percent" BIGINT NOT NULL DEFAULT 50,
	"max_attempts" BIGINT NOT NULL DEFAULT 1,
	"pool_size" BIGINT NOT NULL,
	"opens" BIGINT NOT NULL DEFAULT 0,
	"closes" BIGINT NOT NULL DEFAULT 0,
	"results_release" text NOT NULL DEFAULT 'after_close',
	"state" text NOT NULL DEFAULT 'draft',
	"created_by" text NOT NULL,
	"approved_by" text,
	"created" BIGINT NOT NULL,
	CONSTRAINT "quiz_kind_check" CHECK("kind" IN ('diagnostic','daily_practice','weekly','module_test','mid_course','final')),
	CONSTRAINT "quiz_state_check" CHECK("state" IN ('draft','under_review','approved','published','archived')),
	CONSTRAINT "quiz_release_check" CHECK("results_release" IN ('immediate','after_close','manual')),
	CONSTRAINT "quiz_numbers_check" CHECK("duration_minutes" BETWEEN 1 AND 300 AND "pass_percent" BETWEEN 0 AND 100 AND "max_attempts" BETWEEN 1 AND 10 AND "pool_size" BETWEEN 1 AND 100),
	CONSTRAINT "quiz_publish_check" CHECK("state" IN ('draft','under_review','archived') OR ("approved_by" IS NOT NULL AND "approved_by" <> "created_by"))
);
CREATE INDEX "quiz_course_state_index" ON "quizzes" ("course_id","state");

CREATE TABLE "quiz_pool" (
	"quiz_id" text NOT NULL REFERENCES "quizzes"("id"),
	"question_id" text NOT NULL REFERENCES "questions"("id"),
	PRIMARY KEY("quiz_id","question_id")
);

CREATE TABLE "quiz_attempts" (
	"id" text PRIMARY KEY NOT NULL,
	"quiz_id" text NOT NULL REFERENCES "quizzes"("id"),
	"student_id" text NOT NULL REFERENCES "students"("id"),
	"attempt_no" BIGINT NOT NULL,
	"started" BIGINT NOT NULL,
	"deadline" BIGINT NOT NULL,
	"status" text NOT NULL DEFAULT 'in_progress',
	"served" text NOT NULL,
	"answers" text NOT NULL DEFAULT '{}',
	"saved_at" BIGINT,
	"submitted_at" BIGINT,
	"late" BIGINT NOT NULL DEFAULT 0,
	"graded" text,
	"score" BIGINT,
	"max_score" BIGINT,
	"released" BIGINT NOT NULL DEFAULT 0,
	UNIQUE("quiz_id","student_id","attempt_no"),
	CONSTRAINT "attempt_status_check" CHECK("status" IN ('in_progress','submitted')),
	CONSTRAINT "attempt_graded_check" CHECK("status" = 'in_progress' OR ("graded" IS NOT NULL AND "score" IS NOT NULL AND "max_score" IS NOT NULL))
);
-- At most one in-progress attempt per learner per quiz (a second tab resumes the first).
CREATE UNIQUE INDEX "one_open_attempt" ON "quiz_attempts" ("quiz_id","student_id") WHERE "status" = 'in_progress';
CREATE INDEX "attempt_student_index" ON "quiz_attempts" ("student_id","started");

CREATE TABLE "mark_overrides" (
	"id" text PRIMARY KEY NOT NULL,
	"attempt_id" text NOT NULL REFERENCES "quiz_attempts"("id"),
	"question_id" text NOT NULL REFERENCES "questions"("id"),
	"marks" BIGINT NOT NULL,
	"reason" text NOT NULL,
	"by_user" text NOT NULL REFERENCES "students"("id"),
	"created" BIGINT NOT NULL,
	CONSTRAINT "override_marks_check" CHECK("marks" >= 0),
	CONSTRAINT "override_reason_check" CHECK(length("reason") >= 10)
);
