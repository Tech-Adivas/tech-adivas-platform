-- A programme brochure uploaded from the Content studio is a file like any other (private object storage, this table is the only way to find it).
ALTER TABLE "files" DROP CONSTRAINT "file_context_check";
ALTER TABLE "files" ADD CONSTRAINT "file_context_check" CHECK("context" IN ('assignment_submission','course_asset','work_submission','programme_brochure'));
