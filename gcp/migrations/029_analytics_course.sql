-- Data Analytics & Power BI (ADV-DA-201): a 90-hour, 12-week course with weighted, trainer-graded assessment.
-- Additive only. Enrolments, progress, submissions and fees refer to the course id and are untouched.
-- A stable code on an assignment (for example DA-L05) lets labs and assessments be imported again without creating duplicates, and lets the course's
-- certification policy name the work that counts. `component` is the weighted assessment component a graded piece of work belongs to ('' = not weighted).
ALTER TABLE "assignments" ADD COLUMN "code" text NOT NULL DEFAULT '';
ALTER TABLE "assignments" ADD COLUMN "component" text NOT NULL DEFAULT '';
CREATE UNIQUE INDEX "assignment_code_version_index" ON "assignments" ("course_id","code","version") WHERE "code" <> '';
-- Questions point at the lesson that teaches them, as well as the module.
ALTER TABLE "questions" ADD COLUMN "lesson_ref" text NOT NULL DEFAULT '';
-- The course record: three months, 90 guided hours, 12 weeks (it was a 16-week, 192-hour plan before the 2026 curriculum review).
UPDATE "courses" SET "title" = 'Data Analytics & Power BI', "weeks" = 12, "duration" = '3 months · 90 training hrs',
  "summary" = 'Excel, SQL, Power Query, Power BI, DAX, dashboards and AI-assisted business reporting, with a capstone project.'
  WHERE "id" = 'data-analytics-power-bi';
