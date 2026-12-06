# Data Analytics & Power BI (ADV-DA-201): implementation record

Status: built and verified locally (release 24), **not deployed, not committed**. Content is a **draft** until an academic reviewer approves it in the content studio.

## What it is
12 weeks, 90 guided hours (30 theory, 60 practical), 9 modules, 98 lessons, 18 labs + practical examination + capstone + viva, 250 bilingual question-bank drafts, synthetic retail datasets. Course id `data-analytics-power-bi` (unchanged; enrolments, progress and fees refer to it). Course code `ADV-DA-201` lives in the content (`meta.code`). Fee: the staff-only fee table already holds 22,900 for this course; nothing public shows a fee.

The brief replaces the earlier 16-week, 192-hour plan. The old content file is archived at `content/archive/data-analytics-power-bi.v0.1-16-week.json`.

## How it maps onto the platform (what was reused, what was added)
| Need | Existing mechanism used | Addition (all additive) |
|---|---|---|
| Course, modules, weeks, lessons | `content/courses/<id>.json` baseline + content studio (maker-checker) | optional `meta`, `modules[].hours/theory/practical`, `weeks[].hours/segments` (a week may span two modules), full lesson fields, `labs`, `datasets`, `certification`, `syllabus` in `lib/course-content.ts`; validator extended and tolerant of the older shape |
| Labs and graded work | assignments (kind `lab` / `assignment`), maker-checker publish, submissions, trainer review, competencies | migration `029_analytics_course.sql`: `assignments.code`, `assignments.component`; lab area `analytics`; `.pbix` accepted as a zip package (`lib/uploads.ts`) |
| Datasets | course assets (`files`, private storage) attached to labs as exercise files | `scripts/da/import-course.mjs` uploads them through the API |
| Question bank | `questions` + `question_keys` (answers kept apart), drafts, review, quiz pools | `questions.lesson_ref` (migration 029); `scripts/import-question-bank.mjs` writes it |
| Weighted grading and certification | `certificateEligibility` / `issueCertificate` | `lib/certification.ts` (policy from the course content: component weights, mandatory components, gate, pass mark); blocking checks cannot be overridden even by an administrator |
| Progress | per-week completion | per-lesson completion (`ls:` keys); a week cannot be finished before its lessons are complete (courses with full lessons only) |
| Learner UI | `/learn/course/[id]` | `app/course-learning.tsx`: Overview, Curriculum, Lessons (loaded one at a time), Labs, Assessments, Project, Certification; own scores and certificate standing |
| Public UI | `app/course-content-view.tsx` | programme facts, sample lessons only, lab list (no lab sheets), certification rules; never the fee |

## Grading and certification (configured in `content/da/src/course.json` + `scripts/da/plan.mjs`)
Weights: Excel and SQL practical 20% (DA-L02..L08), Power Query and Data Modelling 20% (DA-L09..L11), DAX and dashboard 25% (DA-L12..L15 and DA-EXAM), final capstone 25% (DA-CAP), practical viva 10% (DA-VIVA). A component is the average of its items (missing work counts as zero). Pass: overall at least 70%; at least 60% in DA-EXAM (the Power BI practical examination); capstone mandatory and accepted by a trainer/academic reviewer; viva mandatory. Module quizzes are formative and do not count. Opening lessons never grants a certificate. The certificate is an ADIVAS certificate; PL-300 is mentioned only as a separate external pathway.

## Build pipeline (all deterministic and re-runnable)
1. `node scripts/da/build-datasets.mjs`: seeded synthetic data (5,000 sales lines, 250 products, 600 customers, 5 branches, 150 returns, 731-day calendar), messy sheet (314 rows, every problem counted), twelve monthly exports with documented quirks, SQL scripts, Excel workbooks, `facts.json` (every figure the course quotes).
2. Sources in `content/da/src/` (lessons, labs, questions, SQL keys, `course.json`); `STYLE.md` is the authoring brief. Figures in text are tokens (`{{inr:all.sales}}`, `{{sql:key}}`) resolved against `facts.json` and the real database; SQL examples are executed to produce their expected output.
3. `node scripts/da/validate-src.mjs all` then `node scripts/da/assemble.mjs` writes `content/courses/data-analytics-power-bi.json`, `content/question-banks/data-analytics-power-bi.json` and the dataset packs (`content/datasets/data-analytics-power-bi/packs/`), after running the platform's own validator.

## Verification actually performed
- 434 unit tests pass (new: `da-datasets` recomputes the facts in SQL on the learner scripts; `da-content` structure, reconciliation, bank, claims; `da-certification` scoring, gate, pass mark, mandatory components, override refusal, lesson progress, `.pbix`).
- 559 end-to-end tests pass; `scripts/da/flow-check.mjs` (local demo, real HTTP and roles) passes every step: batch, publish through maker-checker, lesson gating, dataset download access, lab submission and review, `.pbix` accept/reject, certificate blocked and not overridable, finance/counsellor/parent/trainer/other learners/signed-out refused, public page without fee or lab sheets.
- Question keys: all 250 questions were solved cold by independent reviewers who never saw the keys (SQL questions against the real database). Three differences: two keys were wrong (Excel) and were corrected; one reviewer miss (the key was right). Two ordering questions that allowed two valid orders were rewritten.
- Technical review of every lesson and lab by five specialists (DAX, Power Query, Excel, SQL, dashboards/Service): 119 findings; every one was verified by the fixer and fixed, with the lab-text corrections applied by `scripts/da/apply-lab-fixes.mjs` (including: RLS behaviour for viewers outside any role, REMOVEFILTERS cannot lift RLS, workspace editors not restricted by RLS, a wrong Excel band threshold, the December Total row behaviour in the Power Query lab, a headline measure that did not blank without a Year).
- Production build succeeds; public pages for the course render; no console errors; light, dark, desktop and mobile screenshots reviewed.

## Not verified / limits (be honest with the institute)
- **No Excel, Power BI Desktop, Power BI Service, DAX engine or PostgreSQL GUI was available.** SQL examples were executed (PostgreSQL semantics via PGlite). Excel formulas, Power Query M, DAX and menu descriptions were checked by reading and by independent expert review, not run in the applications. A trainer must dry-run every lab once before release (especially DA-L10 `ParseMonth`, the PivotTable calculated fields, and the RLS lab).
- Tamil in questions and diagrams is machine-assisted and unreviewed by a native speaker (questions are imported as unapproved drafts).
- Power BI Desktop runs on Windows only; Service labs have a local path (View as, trainer demonstration) because sharing needs a licence. The course states this; check Microsoft's current licensing before publishing.
- Dataset downloads need file storage configured in each environment (GCS in production). The importer will fail with "File uploads are not available" otherwise.
- Real devices, Safari and screen readers were not tested.
- A trainer needs a teaching assignment for the course (existing rule) to see and review its submissions; being named on a batch is not enough.
- Existing weekly assessment rows for weeks 13-16 of the old plan (if they were created in production) remain; staff should archive them.

## Publication steps (nothing below has been run in production)
1. Release 24 deploy (backup, build, migrate: `029_analytics_course.sql` updates the course row to 12 weeks / 90 h and adds columns, canary, smoke, approval, traffic) as in `gcp/DEPLOYMENT.md`.
2. As an academic head or institute administrator: `BASE=https://school.techadivas.com EMAIL=... PASSWORD=... node scripts/da/import-course.mjs` (creates 21 **draft** assignments and uploads the dataset packs). Then trainer submits each, a different academic reviewer approves, publish.
3. `node scripts/import-question-bank.mjs data-analytics-power-bi` (unapproved drafts). Academic review in `/admin/questions`; build module quizzes from approved questions.
4. Content studio: start a draft from the baseline, academic review, publish. Until published, the baseline draft is what enrolled learners see; nobody is enrolled automatically.
5. Assign trainers to the course and create batches; enrol learners.
