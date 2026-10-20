-- Practice and certification stay apart. Questions copied from the public course files are shown with their answers on the website
-- (Skill Challenge, course-page skill trial, homepage samples), so they are marked public_practice and lib/quiz.ts refuses them in any
-- quiz that is approved or published. Existing copies (imported by scripts/import-questions.mjs as created_by 'content-import') are marked.
ALTER TABLE "questions" DROP CONSTRAINT "question_source_check";
ALTER TABLE "questions" ADD CONSTRAINT "question_source_check" CHECK("source" IN ('authored','ai_assisted_draft','public_practice'));
UPDATE "questions" SET "source" = 'public_practice' WHERE "created_by" = 'content-import';
