-- A staff account keeps one main role (students.role) and may hold more. A super administrator grants the extra roles;
-- the person chooses which one to act as for the current sign-in (sessions.active_role). Permissions never combine:
-- while acting as a trainer, the person has exactly a trainer's access.
CREATE TABLE "user_roles" (
	"user_id" text NOT NULL REFERENCES "students"("id"),
	"role" text NOT NULL,
	"granted_by" text NOT NULL REFERENCES "students"("id"),
	"granted_at" BIGINT NOT NULL,
	PRIMARY KEY("user_id","role"),
	CONSTRAINT "user_role_check" CHECK("role" IN ('institute_admin','finance_admin','academic_head','trainer','counsellor'))
);
ALTER TABLE "sessions" ADD COLUMN "active_role" text;
