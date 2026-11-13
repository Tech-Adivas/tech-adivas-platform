-- Leave requests (a learner asks to be excused from a class; the batch trainer or an academic/administrative approver decides) and
-- check-in codes (the trainer shows a short code during the class; a learner types it to record their own arrival).
CREATE TABLE IF NOT EXISTS "attendance_leave_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"session_id" text NOT NULL REFERENCES "batch_sessions"("id"),
	"student_id" text NOT NULL REFERENCES "students"("id"),
	"reason" text NOT NULL,
	"status" text NOT NULL DEFAULT 'pending',
	"decided_by" text REFERENCES "students"("id"),
	"decided_at" BIGINT,
	"decision_note" text NOT NULL DEFAULT '',
	"created" BIGINT NOT NULL,
	CONSTRAINT "attendance_leave_status_check" CHECK ("status" IN ('pending','approved','rejected','withdrawn'))
);
CREATE UNIQUE INDEX IF NOT EXISTS "attendance_leave_one_pending" ON "attendance_leave_requests" ("session_id","student_id") WHERE "status" = 'pending';
CREATE INDEX IF NOT EXISTS "attendance_leave_student_index" ON "attendance_leave_requests" ("student_id","created");
CREATE INDEX IF NOT EXISTS "attendance_leave_session_index" ON "attendance_leave_requests" ("session_id","status");

CREATE TABLE IF NOT EXISTS "session_checkin_codes" (
	"session_id" text PRIMARY KEY NOT NULL REFERENCES "batch_sessions"("id"),
	"code" text NOT NULL,
	"created_by" text NOT NULL REFERENCES "students"("id"),
	"created" BIGINT NOT NULL,
	"expires" BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS "session_checkin_attempts" (
	"session_id" text NOT NULL REFERENCES "batch_sessions"("id"),
	"student_id" text NOT NULL REFERENCES "students"("id"),
	"wrong" BIGINT NOT NULL DEFAULT 0,
	"last_attempt" BIGINT NOT NULL,
	PRIMARY KEY ("session_id","student_id")
);
-- A heavier query on the attendance board and analytics groups by learner within a batch; the session lookup is the join key.
CREATE INDEX IF NOT EXISTS "attendance_student_index" ON "attendance" ("student_id");
