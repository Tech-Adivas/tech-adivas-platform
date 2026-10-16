-- Parent / guardian access. A guardian is an account with role 'parent' linked to a learner by a record that STAFF verified.
-- Access follows these links only: the application never trusts a student id supplied by a parent.
CREATE TABLE "guardianships" (
	"id" text PRIMARY KEY NOT NULL,
	"guardian_id" text NOT NULL REFERENCES "students"("id"),
	"student_id" text NOT NULL REFERENCES "students"("id"),
	"relationship" text NOT NULL,
	-- For learners who are not school students, the learner's own consent is recorded and required.
	"learner_consent" BIGINT NOT NULL DEFAULT 0,
	"consent_note" text NOT NULL DEFAULT '',
	"verified_by" text NOT NULL REFERENCES "students"("id"),
	"verified_at" BIGINT NOT NULL,
	"revoked_at" BIGINT,
	"revoked_by" text,
	"revoke_reason" text NOT NULL DEFAULT '',
	"created" BIGINT NOT NULL,
	CONSTRAINT "guardian_relationship_check" CHECK("relationship" IN ('mother','father','guardian','other')),
	CONSTRAINT "guardian_not_self_check" CHECK("guardian_id" <> "student_id"),
	CONSTRAINT "guardian_revoke_check" CHECK(("revoked_at" IS NULL) OR ("revoked_by" IS NOT NULL AND length("revoke_reason") >= 5))
);
CREATE UNIQUE INDEX "one_active_guardianship" ON "guardianships" ("guardian_id","student_id") WHERE "revoked_at" IS NULL;
CREATE INDEX "guardian_by_guardian" ON "guardianships" ("guardian_id") WHERE "revoked_at" IS NULL;
CREATE INDEX "guardian_by_student" ON "guardianships" ("student_id") WHERE "revoked_at" IS NULL;
