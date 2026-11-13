-- Indexes for the queries that run on every sign-in and on the busiest lists (see docs/adivas/59-ARCHITECTURE-SECURITY-PERFORMANCE-AUDIT.md H2).
-- Plain CREATE INDEX IF NOT EXISTS: the tables are small today, so the brief lock is harmless, and the migrator can run this file in a transaction.
-- (attendance by student was added in 089.)
CREATE INDEX IF NOT EXISTS "sessions_student_index" ON "sessions" ("student_id");
CREATE INDEX IF NOT EXISTS "sessions_expires_index" ON "sessions" ("expires");
CREATE INDEX IF NOT EXISTS "enrolments_course_active_index" ON "enrolments" ("course_id") WHERE "active" = 1;
CREATE INDEX IF NOT EXISTS "students_role_active_index" ON "students" ("role") WHERE "active" = 1;
CREATE INDEX IF NOT EXISTS "assignment_submissions_student_index" ON "assignment_submissions" ("student_id");
