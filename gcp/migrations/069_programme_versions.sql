-- Programmes are edited in the Content studio like courses: the same versions table (draft, review, publish) holds programme content,
-- keyed by the programme code. A programme is not a row in "courses", so the foreign key to courses is dropped; the application checks
-- that the id is either an active course or a known programme before it creates a version. Existing rows are unchanged.
ALTER TABLE "course_content_versions" DROP CONSTRAINT IF EXISTS "course_content_versions_course_id_fkey";
