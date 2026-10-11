-- Engineering/company database only (adivas_business). Apply once with MIGRATIONS_DIR=gcp/migrations-business.
-- Contains only what the engineering surface uses: enquiries, company-admin login (students, sessions),
-- rate limiting (limits) and the audit trail. LMS, assessment and course tables are not created here.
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
	"created" BIGINT NOT NULL,
	"role" text DEFAULT 'learner' NOT NULL,
	"audience" text DEFAULT 'college' NOT NULL,
	"consent" BIGINT DEFAULT 0 NOT NULL,
	"consent_note" text DEFAULT '' NOT NULL,
	"hash_iterations" BIGINT DEFAULT 100000 NOT NULL,
	CONSTRAINT account_role_check CHECK(role IN ('admin','trainer','counsellor','learner')),
	CONSTRAINT account_audience_check CHECK(audience IN ('school','college','professional'))
);

CREATE TABLE "audit" (
	"id" text PRIMARY KEY NOT NULL,
	"actor" text NOT NULL,
	"role" text NOT NULL,
	"action" text NOT NULL,
	"resource" text NOT NULL,
	"created" BIGINT NOT NULL
);

CREATE TABLE "sessions" (
	"hash" text PRIMARY KEY NOT NULL,
	"student_id" text NOT NULL,
	"expires" BIGINT NOT NULL,
	FOREIGN KEY ("student_id") REFERENCES "students"("id") ON UPDATE no action ON DELETE no action
);

CREATE UNIQUE INDEX "students_email_unique" ON "students" ("email");
CREATE INDEX "audit_created_index" ON "audit" ("created");
