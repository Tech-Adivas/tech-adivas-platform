-- Managing director, director and manager: read-only oversight roles (assigned by a super administrator).
ALTER TABLE "students" DROP CONSTRAINT "account_role_check";
ALTER TABLE "students" ADD CONSTRAINT "account_role_check" CHECK("role" IN ('admin','trainer','counsellor','learner','super_admin','institute_admin','finance_admin','academic_head','parent','recruiter','md','director','manager'));
ALTER TABLE "user_roles" DROP CONSTRAINT "user_role_check";
ALTER TABLE "user_roles" ADD CONSTRAINT "user_role_check" CHECK("role" IN ('institute_admin','finance_admin','academic_head','trainer','counsellor','md','director','manager'));
