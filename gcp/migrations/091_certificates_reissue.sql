-- A withdrawn (revoked) certificate must not block a corrected one: the one-certificate-per-learner-and-course rule now applies to certificates that are still valid.
ALTER TABLE "certificates" DROP CONSTRAINT IF EXISTS "certificates_student_id_course_id_kind_key";
CREATE UNIQUE INDEX IF NOT EXISTS "certificates_one_valid" ON "certificates" ("student_id","course_id","kind") WHERE "revoked_at" IS NULL;
