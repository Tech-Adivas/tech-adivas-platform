# Dynamic assessment engine (implemented and tested, 12 October 2026)

Code: `lib/quiz.ts`, `lib/grading.ts`, `gcp/migrations/004_assessment_engine.sql`, `app/api/quiz/route.ts`, `app/learn/quiz/page.tsx` (learner), `app/admin/questions/page.tsx` (staff), `scripts/import-questions.mjs`.

## What it does
- **Question bank** (`questions`, `question_keys`): normalised records with course, week, tier (School/College/Professional), type (single choice, multiple choice, sequencing, matching), difficulty, marks, bilingual Tamil/English body, optional diagram, review status and source. **Answer keys live in a separate table** so no learner-facing query can select them.
- **Review workflow:** Draft, Under review, Approved. Authors cannot approve their own questions (service rule plus a database constraint). Only approved questions can join a quiz. The 763 drafted questions import as `ai_assisted_draft` / draft.
- **Quizzes:** kinds (diagnostic, daily practice, weekly, module test, mid-course, final), duration, pass mark, attempts, questions drawn per attempt from a pool, optional audience tier, open/close times, and a results policy (immediately, after the quiz closes, or when staff release). Creator cannot approve their own quiz; a published quiz's pool is frozen.
- **Attempts are server-authoritative:** the server draws and shuffles questions (options shuffled per attempt), stores a snapshot, times the attempt, accepts autosave only inside the window (30-second grace), grades on submit, ignores any client-supplied score, and treats late submissions as "grade only what was saved in time". Submitting twice returns the first receipt (idempotent). A second tab resumes the open attempt. Retakes prefer unseen questions.
- **Nothing sensitive in an open attempt:** no keys, no explanations, no shuffle map. Explanations and correct answers appear only when the release policy allows, after submission. Past results use the stored snapshot, so later question edits never change them.
- **Staff tools:** per-question mark override (reason required, original kept in `mark_overrides`, audited), release results, attempt list, question analytics (share correct, most common wrong options). Trainers are limited to courses they are assigned to; academic head and administrators see all courses.
- **Learner page:** `/learn/quiz` with Tamil/English switch that keeps answers, countdown from the server clock, autosave, resume, receipt, and results.

## Evidence
- `tests/quiz.test.mjs`: 16 tests on PostgreSQL covering permissions, scoping, maker-checker, key-leak scans, tampering, idempotency, timing, release policies, retakes, snapshots, overrides, analytics, grading rules. Deliberately weakened code (leaking explanations, counting late answers, dropping the enrolment check) was caught by the tests.
- `tests/e2e/run.mjs`: the assessment journey over HTTP against the running app and the project's own migrations: import, review, publish, attempt, result (84 checks pass in total with the earlier fee and lead checks).
- Browser: learner signed in, started the quiz, switched to Tamil without losing answers, autosaved, submitted, saw the server-graded result with Tamil explanations.

## Not implemented (do not assume)
Fill-in-the-blank, short-answer, code-reading with execution, image-hotspot, practical upload and project-submission question types; question pools by tag or difficulty targeting; editing an approved question (create a new one and swap it in a draft quiz); staff UI for writing a new question from scratch (API exists, importer is the main path today); automated Tamil quality checks (only presence of Tamil is validated: **a native speaker must review the Tamil**); retake scheduling per learner; proctoring or plagiarism controls; bulk release scheduling; QTI export.
