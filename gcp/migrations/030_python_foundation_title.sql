-- The public name of the Python course is simply "Python Foundation". Only this course record changes: id, slug, enrolments, batches,
-- progress, grades and certificates all refer to the course id and are untouched. Titles stored as text copies of the course name
-- (weekly assessment, quiz and assignment titles are created as "<course title> · Week n") are updated for this course only.
UPDATE "courses" SET "title" = 'Python Foundation' WHERE "id" = 'python-foundation-programming-foundation-with-python';
UPDATE "assessments" SET "title" = replace(replace("title", 'Python foundation - Programming Foundation with Python', 'Python Foundation'), 'Python Programming Foundation', 'Python Foundation') WHERE "course_id" = 'python-foundation-programming-foundation-with-python';
UPDATE "quizzes" SET "title" = replace(replace("title", 'Python foundation - Programming Foundation with Python', 'Python Foundation'), 'Python Programming Foundation', 'Python Foundation') WHERE "course_id" = 'python-foundation-programming-foundation-with-python';
UPDATE "assignments" SET "title" = replace(replace("title", 'Python foundation - Programming Foundation with Python', 'Python Foundation'), 'Python Programming Foundation', 'Python Foundation') WHERE "course_id" = 'python-foundation-programming-foundation-with-python';
