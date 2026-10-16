-- Recruiter accounts: an employer's own sign-in, limited to the applicants of that employer's openings. Staff still create employers and openings.
ALTER TABLE "students" DROP CONSTRAINT "account_role_check";
ALTER TABLE "students" ADD CONSTRAINT "account_role_check" CHECK("role" IN ('admin','trainer','counsellor','learner','super_admin','institute_admin','finance_admin','academic_head','parent','recruiter'));
CREATE TABLE "employer_users" (
	"user_id" text PRIMARY KEY NOT NULL REFERENCES "students"("id"),
	"employer_id" text NOT NULL REFERENCES "employers"("id"),
	"created_by" text NOT NULL REFERENCES "students"("id"),
	"created" BIGINT NOT NULL
);
CREATE INDEX "employer_users_employer_index" ON "employer_users" ("employer_id");
-- A learner chooses, application by application, whether the employer may see their email and phone.
ALTER TABLE "job_applications" ADD COLUMN "share_contact" BIGINT NOT NULL DEFAULT 0;
