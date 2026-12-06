-- Preserve existing course-wide tasks. New UI-created tasks use explicit batch delivery.
ALTER TABLE assignments ADD COLUMN delivery_mode text NOT NULL DEFAULT 'course' CHECK(delivery_mode IN ('course','batch'));
CREATE TABLE assignment_batches (
 id text PRIMARY KEY, assignment_id text NOT NULL REFERENCES assignments(id), batch_id text NOT NULL REFERENCES batches(id),
 assigned_by text NOT NULL REFERENCES students(id), created bigint NOT NULL,
 status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','cancelled'))
);
CREATE UNIQUE INDEX one_active_written_delivery ON assignment_batches(assignment_id,batch_id) WHERE status='active';
CREATE INDEX written_delivery_batch ON assignment_batches(batch_id,status);
