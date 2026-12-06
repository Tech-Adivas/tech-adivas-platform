-- Additive migration. Does not alter any table from 001. Timestamps are epoch milliseconds (BIGINT) and ids are text,
-- matching 001. Requires the btree_gist extension (supported by Cloud SQL for PostgreSQL) so that the database itself
-- refuses overlapping trainer or room bookings. Staff and learners are both rows in "students" (see 001), so staff
-- references point there.
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ---------------------------------------------------------------------------------------------------------------------
-- Admissions. Marketing leads are deliberately separate from enrolled students: a lead is not a student until an
-- application is approved and an account exists.
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE "leads" (
	"id" text PRIMARY KEY NOT NULL,
	"enquiry_id" text REFERENCES "enquiries"("id"),
	"name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text NOT NULL,
	"place" text NOT NULL DEFAULT '',
	"interest_course_id" text REFERENCES "courses"("id"),
	"source" text NOT NULL DEFAULT 'website',
	"status" text NOT NULL DEFAULT 'new',
	"owner_id" text REFERENCES "students"("id"),
	"next_follow_up" BIGINT,
	"created" BIGINT NOT NULL,
	"updated" BIGINT NOT NULL,
	CONSTRAINT "lead_status_check" CHECK("status" IN ('new','contacted','counselling','assessed','applied','converted','closed'))
);
CREATE INDEX "lead_owner_status_index" ON "leads" ("owner_id","status");
CREATE INDEX "lead_follow_up_index" ON "leads" ("next_follow_up") WHERE "status" NOT IN ('converted','closed');

CREATE TABLE "lead_followups" (
	"id" text PRIMARY KEY NOT NULL,
	"lead_id" text NOT NULL REFERENCES "leads"("id"),
	"staff_id" text NOT NULL REFERENCES "students"("id"),
	"note" text NOT NULL,
	"due" BIGINT,
	"done" BIGINT,
	"created" BIGINT NOT NULL
);
CREATE INDEX "followup_lead_index" ON "lead_followups" ("lead_id","created");

CREATE TABLE "applications" (
	"id" text PRIMARY KEY NOT NULL,
	"lead_id" text REFERENCES "leads"("id"),
	"student_id" text REFERENCES "students"("id"),
	"course_id" text NOT NULL REFERENCES "courses"("id"),
	"status" text NOT NULL DEFAULT 'submitted',
	"fee_confirmed" BIGINT NOT NULL DEFAULT 0,
	"decided_by" text REFERENCES "students"("id"),
	"decided_at" BIGINT,
	"created" BIGINT NOT NULL,
	CONSTRAINT "application_status_check" CHECK("status" IN ('submitted','approved','rejected','withdrawn')),
	CONSTRAINT "application_owner_check" CHECK("lead_id" IS NOT NULL OR "student_id" IS NOT NULL),
	CONSTRAINT "approval_needs_decider_check" CHECK("status" NOT IN ('approved','rejected') OR ("decided_by" IS NOT NULL AND "decided_at" IS NOT NULL))
);
CREATE INDEX "application_course_status_index" ON "applications" ("course_id","status");

-- ---------------------------------------------------------------------------------------------------------------------
-- Batches, rooms and timetable. A course can have many batches (online or offline) with different trainers.
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE "rooms" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL UNIQUE,
	"kind" text NOT NULL,
	"capacity" BIGINT NOT NULL,
	"active" BIGINT NOT NULL DEFAULT 1,
	CONSTRAINT "room_kind_check" CHECK("kind" IN ('classroom','lab')),
	CONSTRAINT "room_capacity_check" CHECK("capacity" > 0)
);

CREATE TABLE "batches" (
	"id" text PRIMARY KEY NOT NULL,
	"code" text NOT NULL UNIQUE,
	"course_id" text NOT NULL REFERENCES "courses"("id"),
	"mode" text NOT NULL,
	"trainer_id" text REFERENCES "students"("id"),
	"capacity" BIGINT NOT NULL,
	"starts_on" BIGINT NOT NULL,
	"status" text NOT NULL DEFAULT 'planned',
	"created" BIGINT NOT NULL,
	CONSTRAINT "batch_mode_check" CHECK("mode" IN ('online','offline')),
	CONSTRAINT "batch_status_check" CHECK("status" IN ('planned','open','running','completed','cancelled')),
	CONSTRAINT "batch_capacity_check" CHECK("capacity" > 0)
);
CREATE INDEX "batch_course_status_index" ON "batches" ("course_id","status");

CREATE TABLE "batch_members" (
	"batch_id" text NOT NULL REFERENCES "batches"("id"),
	"student_id" text NOT NULL REFERENCES "students"("id"),
	"application_id" text REFERENCES "applications"("id"),
	"status" text NOT NULL DEFAULT 'active',
	"joined" BIGINT NOT NULL,
	PRIMARY KEY("batch_id","student_id"),
	CONSTRAINT "member_status_check" CHECK("status" IN ('active','transferred','withdrawn','completed'))
);
CREATE INDEX "member_student_index" ON "batch_members" ("student_id");

CREATE TABLE "batch_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"batch_id" text NOT NULL REFERENCES "batches"("id"),
	"trainer_id" text NOT NULL REFERENCES "students"("id"),
	"room_id" text REFERENCES "rooms"("id"),
	"starts" BIGINT NOT NULL,
	"ends" BIGINT NOT NULL,
	"topic" text NOT NULL DEFAULT '',
	"status" text NOT NULL DEFAULT 'scheduled',
	CONSTRAINT "session_time_check" CHECK("ends" > "starts"),
	CONSTRAINT "session_status_check" CHECK("status" IN ('scheduled','held','cancelled')),
	-- A trainer cannot be in two live sessions at once; a room cannot host two live sessions at once.
	CONSTRAINT "trainer_no_overlap" EXCLUDE USING gist ("trainer_id" WITH =, int8range("starts","ends",'[)') WITH &&) WHERE ("status" <> 'cancelled'),
	CONSTRAINT "room_no_overlap" EXCLUDE USING gist ("room_id" WITH =, int8range("starts","ends",'[)') WITH &&) WHERE ("status" <> 'cancelled' AND "room_id" IS NOT NULL)
);
CREATE INDEX "session_batch_index" ON "batch_sessions" ("batch_id","starts");

CREATE TABLE "attendance" (
	"session_id" text NOT NULL REFERENCES "batch_sessions"("id"),
	"student_id" text NOT NULL REFERENCES "students"("id"),
	"status" text NOT NULL,
	"marked_by" text NOT NULL REFERENCES "students"("id"),
	"marked_at" BIGINT NOT NULL,
	PRIMARY KEY("session_id","student_id"),
	CONSTRAINT "attendance_status_check" CHECK("status" IN ('present','absent','late','excused'))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- Assignments / practical submissions. Published assignment versions are immutable: edits create a new version row.
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE "assignments" (
	"id" text PRIMARY KEY NOT NULL,
	"course_id" text NOT NULL REFERENCES "courses"("id"),
	"week" BIGINT NOT NULL,
	"title" text NOT NULL,
	"brief" text NOT NULL,
	"rubric" text NOT NULL DEFAULT '[]',
	"state" text NOT NULL DEFAULT 'draft',
	"version" BIGINT NOT NULL DEFAULT 1,
	"created" BIGINT NOT NULL,
	CONSTRAINT "assignment_state_check" CHECK("state" IN ('draft','under_review','approved','published','archived'))
);
CREATE INDEX "assignment_course_index" ON "assignments" ("course_id","week","state");

CREATE TABLE "assignment_submissions" (
	"id" text PRIMARY KEY NOT NULL,
	"assignment_id" text NOT NULL REFERENCES "assignments"("id"),
	"assignment_version" BIGINT NOT NULL,
	"student_id" text NOT NULL REFERENCES "students"("id"),
	"attempt" BIGINT NOT NULL DEFAULT 1,
	"content" text NOT NULL,
	"status" text NOT NULL DEFAULT 'submitted',
	"score" BIGINT,
	"feedback" text NOT NULL DEFAULT '',
	"reviewed_by" text REFERENCES "students"("id"),
	"reviewed_at" BIGINT,
	"created" BIGINT NOT NULL,
	UNIQUE("assignment_id","student_id","attempt"),
	CONSTRAINT "submission_status_check" CHECK("status" IN ('submitted','needs_resubmission','accepted'))
);

-- ---------------------------------------------------------------------------------------------------------------------
-- Certificates. The verification code is random and unguessable; revocation keeps the record for audit.
-- ---------------------------------------------------------------------------------------------------------------------
CREATE TABLE "certificates" (
	"id" text PRIMARY KEY NOT NULL,
	"student_id" text NOT NULL REFERENCES "students"("id"),
	"course_id" text NOT NULL REFERENCES "courses"("id"),
	"kind" text NOT NULL DEFAULT 'adivas-completion',
	"verify_code" text NOT NULL UNIQUE,
	"issued_by" text NOT NULL REFERENCES "students"("id"),
	"issued_at" BIGINT NOT NULL,
	"revoked_at" BIGINT,
	UNIQUE("student_id","course_id","kind"),
	CONSTRAINT "certificate_kind_check" CHECK("kind" IN ('adivas-completion'))
);
