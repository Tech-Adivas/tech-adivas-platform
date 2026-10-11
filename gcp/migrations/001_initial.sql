-- Fresh GCP PostgreSQL database only. Tables are ordered by foreign-key dependency. Apply once through the migration job.
CREATE TABLE "enquiries" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text NOT NULL,
	"interest" text NOT NULL,
	"message" text NOT NULL,
	"created" BIGINT NOT NULL
);

CREATE TABLE "limits" (
	"key" text PRIMARY KEY NOT NULL,
	"count" BIGINT NOT NULL,
	"until" BIGINT NOT NULL
);

CREATE TABLE "students" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text NOT NULL,
	"place" text NOT NULL,
	"password_hash" text NOT NULL,
	"salt" text NOT NULL,
	"must_change" BIGINT DEFAULT 1 NOT NULL,
	"active" BIGINT DEFAULT 1 NOT NULL,
	"created" BIGINT NOT NULL
);

CREATE TABLE "assessments" (
	"id" text PRIMARY KEY NOT NULL,
	"course_id" text NOT NULL,
	"kind" text NOT NULL,
	"audience" text DEFAULT 'all' NOT NULL,
	"week" BIGINT NOT NULL,
	"title" text NOT NULL,
	"definition" text NOT NULL,
	"state" text DEFAULT 'draft' NOT NULL,
	"version" BIGINT DEFAULT 1 NOT NULL,
	"opens" BIGINT DEFAULT 0 NOT NULL,
	"closes" BIGINT DEFAULT 0 NOT NULL,
	"created" BIGINT NOT NULL,
	CONSTRAINT "assessment_kind_check" CHECK("assessments"."kind" IN ('weekly','career')),
	CONSTRAINT "assessment_state_check" CHECK("assessments"."state" IN ('draft','published','archived'))
);

CREATE TABLE "audit" (
	"id" text PRIMARY KEY NOT NULL,
	"actor" text NOT NULL,
	"role" text NOT NULL,
	"action" text NOT NULL,
	"resource" text NOT NULL,
	"created" BIGINT NOT NULL
);

CREATE TABLE "courses" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"category" text NOT NULL,
	"summary" text NOT NULL,
	"duration" text NOT NULL,
	"fee" BIGINT NOT NULL,
	"weeks" BIGINT NOT NULL,
	"active" BIGINT DEFAULT 1 NOT NULL
);

CREATE TABLE "attempts" (
	"id" text PRIMARY KEY NOT NULL,
	"student_id" text NOT NULL,
	"week" BIGINT NOT NULL,
	"score" BIGINT NOT NULL,
	"total" BIGINT NOT NULL,
	"created" BIGINT NOT NULL,
	FOREIGN KEY ("student_id") REFERENCES "students"("id") ON UPDATE no action ON DELETE no action
);

CREATE TABLE "progress" (
	"student_id" text NOT NULL,
	"lesson_id" text NOT NULL,
	"completed" BIGINT NOT NULL,
	PRIMARY KEY("student_id", "lesson_id"),
	FOREIGN KEY ("student_id") REFERENCES "students"("id") ON UPDATE no action ON DELETE no action
);

CREATE TABLE "sessions" (
	"hash" text PRIMARY KEY NOT NULL,
	"student_id" text NOT NULL,
	"expires" BIGINT NOT NULL,
	FOREIGN KEY ("student_id") REFERENCES "students"("id") ON UPDATE no action ON DELETE no action
);

CREATE TABLE "counselling" (
	"staff_id" text NOT NULL,
	"student_id" text NOT NULL,
	PRIMARY KEY("staff_id", "student_id"),
	FOREIGN KEY ("staff_id") REFERENCES "students"("id") ON UPDATE no action ON DELETE no action,
	FOREIGN KEY ("student_id") REFERENCES "students"("id") ON UPDATE no action ON DELETE no action
);

CREATE TABLE "drafts" (
	"student_id" text NOT NULL,
	"assessment_id" text NOT NULL,
	"answers" text NOT NULL,
	"version" BIGINT NOT NULL,
	"updated" BIGINT NOT NULL,
	PRIMARY KEY("student_id", "assessment_id"),
	FOREIGN KEY ("student_id") REFERENCES "students"("id") ON UPDATE no action ON DELETE no action,
	FOREIGN KEY ("assessment_id") REFERENCES "assessments"("id") ON UPDATE no action ON DELETE no action
);

CREATE TABLE "enrolments" (
	"student_id" text NOT NULL,
	"course_id" text NOT NULL,
	"starts" BIGINT NOT NULL,
	"active" BIGINT DEFAULT 1 NOT NULL,
	PRIMARY KEY("student_id", "course_id"),
	FOREIGN KEY ("student_id") REFERENCES "students"("id") ON UPDATE no action ON DELETE no action,
	FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON UPDATE no action ON DELETE no action
);

CREATE TABLE "modules" (
	"id" text PRIMARY KEY NOT NULL,
	"course_id" text NOT NULL,
	"week" BIGINT NOT NULL,
	"title" text NOT NULL,
	"content" text NOT NULL,
	"activity" text NOT NULL,
	"state" text DEFAULT 'draft' NOT NULL,
	FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON UPDATE no action ON DELETE no action
);

CREATE TABLE "submissions" (
	"id" text PRIMARY KEY NOT NULL,
	"student_id" text NOT NULL,
	"assessment_id" text NOT NULL,
	"answers" text NOT NULL,
	"snapshot" text NOT NULL,
	"report" text NOT NULL,
	"review" text DEFAULT '' NOT NULL,
	"review_score" BIGINT,
	"reviewed_by" text,
	"reviewed_at" BIGINT,
	"created" BIGINT NOT NULL,
	FOREIGN KEY ("student_id") REFERENCES "students"("id") ON UPDATE no action ON DELETE no action,
	FOREIGN KEY ("assessment_id") REFERENCES "assessments"("id") ON UPDATE no action ON DELETE no action
);

CREATE TABLE "teaching" (
	"staff_id" text NOT NULL,
	"course_id" text NOT NULL,
	PRIMARY KEY("staff_id", "course_id"),
	FOREIGN KEY ("staff_id") REFERENCES "students"("id") ON UPDATE no action ON DELETE no action,
	FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON UPDATE no action ON DELETE no action
);

CREATE UNIQUE INDEX "students_email_unique" ON "students" ("email");

CREATE INDEX "assessment_course_index" ON "assessments" ("course_id","state");

CREATE INDEX "audit_created_index" ON "audit" ("created");

CREATE INDEX "module_course_index" ON "modules" ("course_id","week");

CREATE UNIQUE INDEX "one_submission_per_learner" ON "submissions" ("student_id","assessment_id");

CREATE INDEX "submission_assessment_index" ON "submissions" ("assessment_id","created");

ALTER TABLE "students" ADD "role" text DEFAULT 'learner' NOT NULL;

ALTER TABLE "students" ADD "audience" text DEFAULT 'college' NOT NULL;

ALTER TABLE "students" ADD "consent" BIGINT DEFAULT 0 NOT NULL;

ALTER TABLE "students" ADD "consent_note" text DEFAULT '' NOT NULL;

ALTER TABLE "students" ADD "hash_iterations" BIGINT DEFAULT 100000 NOT NULL;

ALTER TABLE students ADD CONSTRAINT account_role_check CHECK(role IN ('admin','trainer','counsellor','learner'));

ALTER TABLE students ADD CONSTRAINT account_audience_check CHECK(audience IN ('school','college','professional'));
