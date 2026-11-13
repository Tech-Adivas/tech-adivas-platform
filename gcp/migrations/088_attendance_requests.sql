-- Late attendance: a trainer marks a class directly from 6 hours before it starts until 12 hours after it ends. After that the trainer sends the proposed marks with a
-- reason, and the academic head (or super administrator) approves or rejects them. Approving records the marks exactly as proposed. One request waits per class.
CREATE TABLE IF NOT EXISTS "attendance_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"session_id" text NOT NULL REFERENCES "batch_sessions"("id"),
	"requested_by" text NOT NULL REFERENCES "students"("id"),
	"reason" text NOT NULL,
	"entries" text NOT NULL,
	"status" text NOT NULL DEFAULT 'pending',
	"decided_by" text REFERENCES "students"("id"),
	"decided_at" BIGINT,
	"decision_note" text NOT NULL DEFAULT '',
	"created" BIGINT NOT NULL,
	CONSTRAINT "attendance_request_status_check" CHECK ("status" IN ('pending','approved','rejected'))
);
CREATE UNIQUE INDEX IF NOT EXISTS "attendance_request_one_pending" ON "attendance_requests" ("session_id") WHERE "status" = 'pending';
CREATE INDEX IF NOT EXISTS "attendance_request_status_index" ON "attendance_requests" ("status","created");
