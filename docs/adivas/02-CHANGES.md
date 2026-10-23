# ADIVAS — changes in this release (12 October 2026)

Scope: the first verified increment of Phase 1. This is **not** the whole platform; see `01-AUDIT.md` §9 for what remains.

## Delivered and verified

| Change | Files | Verification |
|---|---|---|
| Independent course taxonomy (program type, subject, level) over the 55 verified records. No record duplicated; fees/hours/weeks untouched; Cloud & DevOps stays ₹34,900. | `lib/taxonomy.ts` | 8 unit tests (`tests/taxonomy.test.mjs`) |
| Catalogue with filters (type, subject, level, duration, search), shareable URLs, accessible controls, mobile filter drawer | `app/catalogue.tsx`, `app/catalogue.css`, `app/school/courses/page.tsx` | Browser check at 1024px and 375px; no horizontal scroll; URL filters verified (7 advanced programming courses) |
| Course detail pages for all 55 courses (collapsible sections, JSON-LD `Course`, related programmes). Fields the institute has not supplied (prerequisites, weekly syllabus, tools) say so instead of inventing content. | `app/school/courses/[id]/page.tsx` | `next build` generates 55 static pages; one page viewed in browser |
| Migration 002: leads, follow-ups, applications, rooms, batches, members, sessions, attendance, assignments, submissions, certificates. Trainer and room double-booking refused by the database. | `gcp/migrations/002_admissions_batches_academics.sql` | 11 tests on PostgreSQL (PGlite) incl. overlap, back-to-back, cancellation, constraints (`tests/migrations.test.mjs`) |
| Test runner (`npm test`), `typecheck` script | `package.json`, `tests/` | 19/19 pass |
| Dev-only CSP relaxation (`'unsafe-eval'` when `NODE_ENV!=='production'`) so `next dev` hydrates. Production CSP unchanged. | `next.config.mjs` | Confirmed hydration failed before, works after |

Also: `docs/adivas/01-AUDIT.md` (audit, gap analysis, roadmap).

## Not done (do not assume it exists)

Admissions screens/APIs, batch scheduling UI, attendance UI, assignments UI, certificate issuing/verification, fees, parent portal, AI Tutor, content studio, career assessment v2, question-bank table, analytics, notifications, curriculum research and authored syllabi, real Tamil review, Lighthouse/axe accessibility run, load/penetration testing, Docker build, GCP deployment. Migration 002 creates the tables only.

## Deployment and rollback

- Code: standard Cloud Run image build; the catalogue pages are static. Roll back by redeploying the previous revision.
- Database: 002 is additive. The migration job is hash-locked, so **never edit 002 after it has been applied**; fix forward with 003. To undo before any data exists, drop the new tables in reverse dependency order (certificates, assignment_submissions, assignments, attendance, batch_sessions, batch_members, batches, rooms, applications, lead_followups, leads) — take a Cloud SQL backup first.
- 002 runs `CREATE EXTENSION btree_gist`. It is a trusted extension on PostgreSQL 13+, so the schema owner can create it, but **confirm on a staging Cloud SQL instance before production**; the PGlite test does not prove Cloud SQL permissions.
- `pnpm-lock.yaml` gained one devDependency (`@electric-sql/pglite`, test-only, no runtime effect). Docker `--frozen-lockfile` stays valid.

## Open items needing the institute (from the audit)

Duplicate title `das`/`doas`; approved weekly syllabi; diploma title/recognition wording; whether learners should see scores after review; candidate new programmes with fees; email/SMS/payment providers. All course levels and program types in `lib/taxonomy.ts` are **proposed** and need academic sign-off.

## Update — learner feedback release (decision confirmed by the institute)

Weekly-checkpoint practical score (0–10) and trainer feedback are now returned to the learner after the trainer saves the review (`app/api/lms/route.ts` receipts query; shown in `/learn` → Submission receipts). The staff form says so before saving. Career-assessment reviews remain private to the assigned counsellor. Answer keys and automatic scores are still never sent to learners. Verified by a PostgreSQL test (20/20 passing, build and type-check clean). Statements in `gcp/DEPLOYMENT.md` / `VERIFICATION.md` that learners never receive scores are now out of date for weekly reviews.

## Still waiting on content from the institute
Your answers "Yes" to the syllabus and new-programme questions do not contain the material itself. Please send: (1) `das` vs `doas`: the distinguishing titles/scope you want shown; (2) the approved weekly syllabus per course (spreadsheet or document is fine); (3) the new programmes with name, fee, duration, hours and program type. Nothing has been invented in the meantime.

## Update — curriculum, assessments, diagrams and modern education home (12 October 2026)

- **Curriculum for all 55 programmes** in `content/courses/<id>.json` (one file per course; schema and quality gate in `lib/course-content.ts`, rules in `content/AUTHORING.md`): 1,174 weekly plans, 763 bilingual (Tamil/English) questions at School, College and Professional level, 118 sample lessons with diagrams, projects with rubrics, course-specific assessment blueprints. `npm run validate-content` passes for all 55. **All content is AI-assisted draft v0.1; none is approved.** Native Tamil review, trainer accuracy review and reconciliation with the institute's approved syllabus are required before it is treated as final.
- **Course pages** show a Skill Trail, weekly plan, sample lessons with diagrams, a practice lab and project/assessment details (`app/course-content-view.tsx`, `app/practice-lab.tsx`, `app/diagram.tsx`). The practice lab is a public, ungraded demo: answers ship to the browser by design and are separate from graded weekly papers.
- **Education home** (`app/school-home.tsx`): pathway finder, learning ladders, ⌘K / `/` quick search, honest "no placement guarantee" section; real counts only. Sitemap (`app/sitemap.ts`, 5 pages + 55 courses) and robots (`app/robots.ts`, blocks /admin, /learn, /api). Fixed a brand leak where `/school` titles ended with "· Tech Adivas".
- **Verification:** type-check clean; 77 automated tests pass (taxonomy, migrations on PostgreSQL, feedback release, and quality gate for every course); production build succeeds. Browser checks: home, catalogue, course pages (including the 48-week `adse`), practice lab in English and Tamil, pathway finder, search, mobile width. Not done: Lighthouse/axe audit, screen-reader pass, real-device testing, load or security testing, Docker build, GCP deployment.
- **Environment finding:** this project lives under `~/Documents`, where macOS iCloud had evicted files ("dataless"): `node_modules` and several tracked files (`next.config.mjs`, `gcp/Dockerfile`, `.dockerignore`, `gcp/pnpm-lock.yaml`, `next-env.d.ts`) read as empty and made builds fail silently. I restored the tracked files from `HEAD` (and re-applied the one dev-only CSP edit) and reinstalled dependencies. Recommendation: move the repository outside iCloud-synced folders (for example `~/dev`) or turn off "Desktop & Documents" sync for it, or this can recur.

## Update — Skill Challenge and Career Roadmap, sign-in security, production fixes (12 October 2026)

- **Skill Challenge** (`/school/challenge`, `lib/challenge.ts`, `app/api/challenge/route.ts`): six questions drawn from the reviewed-draft question content for the chosen audience level and subject; no account, no contact details, nothing stored. Graded on the server using a signed, expiring ticket (tampering is refused); the payload never carries answers. The result lists what was measured, strengths, skills to practise, bilingual explanations, and a **Career Roadmap**: one step per level from a starting point that reflects the result, same-level alternatives, the first weeks' labs, prerequisites, and a note separating measured / expressed / estimated. A counsellor form is offered but optional. It is a learning aid, not an aptitude test or a career prediction. Verified by 6 unit tests, 6 end-to-end checks, and a browser run in English and Tamil. Found and fixed: subjects whose only programme is a diploma returned no pathway.
- **Sign-in security:** authenticator-app MFA (required for privileged roles), recovery codes, encrypted secrets, replay protection, password reset, staff idle timeout, admin roles recognised in the older routes. See `07-DEPLOYMENT-AND-OPERATIONS.md`.
- **Production blockers found by running the real container and fixed:** Dockerfile missing `pnpm-workspace.yaml`; same-origin check rejecting every real browser POST behind Cloud Run.
- **Environment:** project moved to `~/dev/adivas-lms` (local disk); disk space freed from 2.7 GB to 36 GB free (Docker build cache and unused images, app caches).
- **Verification now:** 135 automated tests, 119 HTTP end-to-end checks (`npm run e2e`), production build, Docker image build and run (107 end-to-end checks against the container).

## Update — student and trainer portals, batches, attendance, assignments, certificates (12 October 2026)

**Data layer (tested on PostgreSQL):** `lib/ops.ts` (rooms, batches, holidays, timetable with trainer and room clash refusal by the database, capacity guarded atomically, one active batch per course, transfers, attendance with percentage = present+late over counted classes excluding excused, learner timetable), `lib/learning.ts` (assignment authoring with maker-checker, learner submissions with attempt limits and late flags, review with scores and feedback, week progress, the learner dashboard, a trainer's view of one learner with explainable attention flags, certificates with eligibility checks, override-with-reason, revocation and public verification), migration `006_portals.sql`.

**Learner screens:** `/learn/home` (continue learning, next class with room and trainer, weekly progress, upcoming assessments, pending assignments, attendance, trainer feedback, certificates), `/learn/course/[id]` (weekly plan that unlocks with the schedule, lessons with diagrams, mark a week complete), `/learn/assignments` (brief, marking guide, submit, resubmit, feedback). Learners are sent to the dashboard after sign-in; the older workspace remains at `/learn?legacy=1`.

**Trainer screens:** `/trainer` (batches, review queue count), `/trainer/batch/[id]` (roster with attendance and progress, classes, attendance sheet), `/trainer/learner/[id]` (progress, attendance, assignments, quizzes, attention flags that each state the fact behind them), `/trainer/assignments` (review queue and review form; create, send for review, approve, publish).

**Operations and admin screens:** `/admin/batches` (rooms and labs, batches, members, transfers, classes, cancel, holidays and make-up classes), `/admin/certificates` (requirement check, issue, override with recorded reason). **Public:** `/verify` and `/verify/[code]` (shows name, course, date and the note that it is not an accredited qualification; school-age learners appear as first name and last initial).

**Evidence:** 20 new data-layer tests (ops 9, learning 11) with deliberate-break checks on trainer scoping, capacity, week unlocking and certificate eligibility; 177 end-to-end checks on the dev server and 171 against the production container; browser checks of the learner dashboard, course page and assignments, trainer home, batch page, attendance sheet, learner view and review queue, admin batches and certificates (after MFA), and the verify page. A mobile-width dashboard was viewed.

**Not built:** file uploads for assignments (text submissions only; needs the storage design), notifications (email/SMS) for classes, grades or reminders, parent view of attendance and progress, bulk class scheduling (recurring timetables), editing a scheduled class's room, payment-linked batch admission, QR code on certificates (a verification link and code are provided), printable certificate PDF, learner self-service batch transfer requests, offline access, and an accessibility audit of the new screens. Holiday dates are entered by staff; none are pre-filled.

## Update — file uploads for assignment work (12 October 2026)

Learners can attach up to 5 files (10 MB each, 25 MB total, 200 MB per learner) to assignment work; trainers open them from the review page. Design, controls, Google Cloud setup commands and the exact verification boundary are in `08-FILE-STORAGE.md`. Defects found while building it: the filename sanitiser stripped the combining marks of Tamil script (fixed and tested with Tamil names), an empty zip archive was accepted (now refused), and the site-wide Content-Security-Policy overrode the route's sandbox policy on downloads (a dedicated rule in `next.config.mjs` now applies). Verification: 12 upload unit tests (plus deliberate-break checks on content checking, download authorisation, zip traversal and failure cleanup), 24 new end-to-end checks, the real upload form and trainer downloads in a browser, and the production container with storage on (195 checks) and off.

## Update — parent and guardian progress view (12 October 2026)

**What a parent can see** (`/parent`, `/parent/child/[id]`, English and Tamil): attendance percentage and recent classes, course progress by week, upcoming classes (with room and trainer), assignment status and score, trainer feedback, **released** assessment results only (a result held back for learners is held back for parents), certificates, upcoming institute holidays, and "things to know" notices that state the fact they rest on (low attendance, weeks behind, overdue or returned assignments) in both languages.

**What a parent can never see:** submitted work or files, answer keys or explanations, assignment briefs and rubrics, the child's email or phone, other learners (including siblings in the same batch), fees or invoices, anything unpublished. Enforced by returning a fixed, minimal shape, and by a test that scans the response for forbidden content.

**How access is controlled (`lib/guardians.ts`, migration `008_guardians.sql`, `/api/parent`, `/api/guardians`):**
- A guardian is a `parent` account linked to a learner by a record created by authorised staff (permission `guardians.manage`: administrators and the academic head) after they check identity themselves. A new guardian gets a one-time temporary password for staff to hand over, which must be changed at first sign-in.
- Access follows the verified links only. The child id in a URL is checked against the parent's links; a missing child, another family's child, an inactive learner and an ended link all return the same "not found".
- **Consent:** for learners not on the school pathway (adults), the learner's own consent must be recorded before a guardian can be linked, and the learner can withdraw it at any time from their dashboard, which ends access immediately. School students cannot withdraw it themselves; the institute manages it. Learners can always see who can view their progress.
- Staff can end a link with a reason; every link, revocation and parent view is audited. Several guardians per learner and several children per guardian are supported.
- Parents have no permissions on any other part of the platform (learner, trainer, fee, lead, quiz and upload APIs all refuse them).

**Evidence:** 9 data-layer tests (with deliberate-break checks on link scoping, revoked links, adult consent, data leakage and result release), 38 new end-to-end checks (including every other API refusing a parent), and a browser run: staff linking, the parent signing in and landing on their own page, the child view in English and Tamil, and a learner stopping sharing.

**Not built / limits:** guardian identity verification is a manual staff check; there is no self-service claim or invitation by email (needs an email provider). **Legal review needed:** whether this consent model satisfies India's Digital Personal Data Protection rules for children's data (verifiable parental consent, no tracking of minors, retention) must be confirmed by a qualified professional. No notifications to parents (SMS/email) yet; parents see events only when they sign in. Bulk or CSV linking, a guardian directory and sibling-linking suggestions are not built.

## Content studio (migration 009)

**What it does:** trainers (for the courses they teach) and academic staff edit course content as versioned drafts. A draft passes the same quality gate as the shipped content (`validateCourse`), needs a change summary and at least one dated https source, and is reviewed by a *different* academic person (enforced in the service and by database CHECK constraints) before an authorised person publishes it. Only one open version per course; publishing archives the previous live version in one transaction; every version is kept, so rollback is "start a new draft from an older version". Live versions get a 12-month review date and can be flagged for review while staying live. Withdrawing live content needs explicit confirmation and returns the course to its baseline JSON.

**Runtime:** `lib/content-store.ts` serves the published studio version if one exists, else the baseline file. The overlay is cached 30 s per instance and a database failure keeps the last known content. The public course page and home page are ISR (`revalidate` 120 s / 300 s) and the studio route revalidates them on publish/withdraw; the learner API and Skill Challenge read through the same store. Lesson resources (https links, videos with a required transcript, uploaded files) render on the course view. Teaching files use `files.context='course_asset'`: staff upload scoped by `content.edit`; downloads are limited to scoped staff and learners enrolled in that course (everyone else gets 404).

**UI:** `/admin/studio` (course list, version history, draft editor with change summary, sources, JSON content editor, quality report, submit/approve/send back/publish/withdraw, file attach) and `/admin/studio/preview`.

**Evidence:** 12 studio service tests + 5 runtime tests (overlay, fallback, cache/DB-failure behaviour, challenge content provider, asset authorisation) with deliberate-break checks; HTTP e2e journey (trainer drafts → author cannot self-approve → academic approves/publishes → visitors see it → withdraw returns baseline → file scoping); unit suite 193/193, e2e 253/253 (dev server), production build OK, browser check of list/start-draft/preview.

**Not built / limits:** the editor is a structured-JSON editor with live quality checks, not a form-per-field visual editor (the preview page shows the rendered result); `fileId` references are not checked against uploaded files until a learner opens them; the production Docker container e2e was not re-run after this change; no email notifications for review requests (needs a provider decision); Tamil text still needs native review before publication.

## Notifications (migration 010)

**What it does:** in-app notifications (bell link with unread count in the learner, trainer, parent and staff navigation; `/notifications` page) plus optional email. Events: content sent for review (to academic reviewers), reviewed/sent back/published (to the author), review due after 12 months (to publishers, once per version), new work submitted (to that course's trainers), work reviewed and certificate issued (to the learner), fee proposal (to people who can approve it) and its decision (to the proposer). Recipients are chosen by permission and course scope on the server, never excluding rules by client input; the actor is never notified of their own action.

**Privacy rules enforced and tested:** email contains only a title and sign-in link; fee amounts never appear in any notification; you can read and mark only your own; off-site links are dropped; a user can switch email off; creating a notification never breaks the action that caused it. Email delivery is claimed per attempt, retried up to 5 times, and a scheduled endpoint (`NOTIFY_CRON_SECRET`) retries and raises review reminders.

**Evidence:** 7 data-layer tests with 5 deliberate-break checks (cross-user mark-read, body leaking into email, trainer scoping, actor exclusion, ignoring the email preference), plus 7 HTTP e2e checks; unit suite and e2e re-run in full.

**Not built / limits:** no SMS/WhatsApp; no notifications to parents (the consent model needs legal review first); no per-event preferences (one email on/off switch); live email delivery through Resend was not exercised against the real service; the bell count refreshes every 60 seconds rather than by push.

## AI tutor (migration 011)

**What it does:** a chat panel on each learner course page. The tutor answers in Tamil or English from the course's approved content that is already open to that learner (outcomes, weeks and lessons up to the current week). It is told to give hints before steps and not to write finished assignment, project or quiz answers. It never receives quiz explanations or answer keys, unopened weeks, or any personal detail. Replies are plain text, labelled AI-generated, with "Report a problem" and "Delete conversation". Reported exchanges (only those) appear for academic staff at `/admin/tutor-reports`.

**Controls:** learners only, enrolled courses only, per-audience switch (school off by default), 1,000-character questions, 30/day and 10/minute limits, history capped at 10 turns, 90-day retention, provider failures store nothing and show a polite message, feature absent unless a provider is configured.

**Evidence:** 7 data-layer tests with a fake provider and 6 deliberate-break checks (unopened weeks leaking, answer keys in context, no enrolment check, no daily limit, cross-learner history, audience gate); HTTP e2e checks for off state and access control; unit 207/207, e2e 266/266, build OK.

**Not verified / limits:** the live provider call and the model's actual behaviour (whether it really withholds answers, handles Tamil well, resists prompt injection) are untested; the rules are in the system prompt and cannot be proven by unit tests, so run a manual red-team and a Tamil review before enabling for learners. No learner-facing consent step for AI use yet (needs legal review for DPDP, especially minors). Voice, mock interviews and code execution are not built.

## Mock interview (migration 012)

**What it does:** text-based interview practice at `/learn/interview`. An AI interviewer asks 5 questions one at a time, either technical (from the learner's own open course material) or behavioural (general workplace situations), then gives written feedback: summary, what went well, what to work on, a note per answer and what to practise. Learners can answer in Tamil or English.

**Decisions made (flag if you disagree):** it is practice, not assessment. No score, grade, rating or hire signal is requested, kept or shown; anything numeric the model adds is dropped by a strict feedback parser. Interviews are private to the learner: no trainer, academic, admin or parent access, deletable at any time, purged after 90 days. Explicit in-app consent is recorded before first use. The interviewer is told never to ask personal questions, to ignore accent, grammar, language, name, gender and background, not to claim any company's real questions, and to treat text in answers as an answer rather than an instruction. Nothing identifying the learner is sent to the provider.

**Controls and evidence:** audience gate, enrolment check, 3/day, one open interview at a time, idle expiry, per-minute rate limit, provider failures never lose or half-save an interview, feedback can be retried. 7 data-layer tests with 7 deliberate-break checks (consent, numeric leakage, session ownership, idle timeout, enrolment, daily cap, audience); HTTP e2e checks for the off state and privacy; unit 214/214, e2e 272/272, build OK.

**Not verified / limits:** live provider behaviour is untested: whether questions are good, whether the model really avoids personal questions and bias, and how it handles Tamil, cannot be proven by unit tests. Run a manual review, including Tamil, and a bias check with varied answer styles before enabling. No voice or video; no role-specific or company-specific question banks (deliberately, to avoid invented "real" questions); consent wording and DPDP handling (especially minors) need legal review.

## Skill Passport (migration 013)

**What it does:** `/learn/passport` shows, for every course a learner is enrolled in, each course outcome with an evidence-based level and the reason for it. Explored = a week covering the outcome is marked complete; Practising = work for such a week was submitted; Proficient = a trainer accepted work for such a week; Proven = Proficient and the completion certificate has been issued and not revoked. Learners can create up to 3 private share links (random token, only its hash stored, chosen courses only, 1-365 days, name hidden unless they opt in, withdrawable). Visitors open `/passport/<token>`; certificates link to the existing `/verify` page.

**Principles:** levels come only from recorded evidence and are recomputed on every view, so they cannot drift or be edited; no scores, rankings, placement claims or external-accreditation language (the page says so); no contact details are ever shown; unknown, expired and withdrawn links look identical; the public page is noindex and sends no referrer; trainers, staff and parents have no passport access (the learner decides who sees it).

**Evidence:** 6 data-layer tests with 8 deliberate-break checks (certificate gate, revoked certificate, acceptance vs submission, expiry/withdrawal, name opt-in, enrolment check on sharing, course filtering, ownership on withdraw); 10 HTTP e2e checks including the public page, noindex, hidden name and revocation; unit 220/220, e2e 282/282, build OK. A flaky assertion in the interview tests (a timestamp matching "92") was found and fixed.

**Limits:** "Explored" relies on the learner marking a week complete; quiz results do not yet feed levels (questions are not consistently linked to outcomes); levels are per outcome as authored in draft course content that has not been academically approved; no PDF/print version, no staff view of a learner's passport, no skills across courses yet; no edge rate limit on the public page yet.

## Placement hub (migration 014)

**What it does:** staff record employers and real openings (each with a written source), publish them to learners who opted in, move applications through a fixed pipeline (applied, shortlisted, interview, offered, joined, rejected; learners alone can withdraw), and record placements. Learners opt in explicitly (and can stop any time, which withdraws open applications), see only openings eligible for their courses, and never see employer contact details. Staff and learners are notified at each step through the notification system.

**Anti-fabrication rules, enforced in code and by database constraints:** an employer appears on the public site only after a SECOND staff member approves it with written evidence (CHECK constraint; leaving "active" removes the listing and re-activating does not restore it); a placement counts publicly only after a second person verifies it (CHECK constraint) AND the learner confirms it (learners can also dispute and delete an unconfirmed record). Public figures are hidden entirely, including the count, until 10 placements pass those checks; after that only the total and groups of at least 3 are shown, never percentages, salaries or per-person details. The public page says plainly that no figure is published yet. Deactivating an employer closes its openings.

**Evidence:** 8 data-layer tests with 10 deliberate-break checks (listing self-approval, verifier independence, learner confirmation, publication threshold, small-group suppression, opt-in, status flow, course eligibility, dispute rules, listing removal) and a gap found and closed (small-group suppression had no test data); 33 HTTP e2e checks covering the full journey; unit and e2e suites and build re-run in full.

**Not built / limits:** no employer portal or login; no CV/resume upload or sharing of the Skill Passport inside applications (learners can still share their passport link themselves); no salary, interview-schedule or offer-letter storage; no per-course placement breakdown; applicants' contact details are not shown to staff in the hub (staff use the existing admissions records); outcome evidence is a written note, not an uploaded document.

## Recurring timetables (migration 015)

**What it does:** a weekly pattern (days, India-time start, length, room, date range) per batch is expanded into the individual classes. Staff preview first (nothing saved) and see the classes, the holidays skipped, and any trainer/room clashes by date. Creation is all-or-nothing unless staff explicitly choose to skip clashing dates. A pattern can be changed or ended "from a date": only future classes that are still scheduled, never hand-edited, not yet started and without attendance are replaced; held classes, attendance, and single classes staff moved or cancelled are kept (reported back). Moving or cancelling one class now marks it as hand-edited. Trainer and active learners are notified when a pattern is added, updated or ended. Upcoming classes that fall on a holiday added later are listed for staff.

**Safety:** one class per pattern per date is enforced by a unique index; the existing exclusion constraints still guard against trainer/room double-booking under concurrent edits (reported as a polite "preview again"); patterns are limited to 366 days and 400 classes at a time and cannot start in the past.

**Evidence:** 11 data-layer tests (fixed clock) with 10 deliberate-break checks; two surviving mutants led to a new test (classes already started today are never removed) and one redundant guard was found (the date check exists twice, harmlessly); 14 HTTP e2e checks; unit 239/239, e2e 320/320, build OK.

**Not built / limits:** no per-class exceptions list beyond hand-edited classes; patterns cannot span more than a year per creation (create again to extend); no calendar (ICS) export or subscribe link; no automatic substitute-trainer handling; no learner-visible "changed from pattern" marker; times use fixed India time (no other time zones); the UI shows clashing dates in the preview but not for a failed change.

## Full local verification pass (all features to date)

**Run:** content validator (55 courses), `tsc`, 239 unit tests, production build, 321 HTTP e2e checks against the dev server, 315 against the production Docker image (the difference is the password-reset checks, which need the dev mail log), and a browser walkthrough as learner, trainer and administrator (with authenticator code) covering the dashboard, course, assignments, quizzes, passport, interview, placements, notifications, trainer review, content studio, batches with a real recurring timetable created from the UI, leads, fees, certificates, guardians, placements and tutor reports.

**Real defects found by testing the production image and fixed:**
1. Publishing or withdrawing studio content made the public course page return 404 in production (`revalidatePath` on a page with `dynamicParams = false`). Fixed by removing `dynamicParams = false`; the container e2e now passes the publish, see, withdraw journey.
2. `/school/placements` was prerendered at build time without a database and would have said "temporarily unavailable" for up to 5 minutes after every deploy, and would lag behind employer approvals. Now rendered on request.
3. Next.js's proxy layer truncates request bodies above 10 MB, which would have silently broken multi-file uploads (limit 25 MB). `experimental.proxyClientMaxBodySize` set to 30 MB, with a new e2e check that sends two 9 MB files through the container.
4. `/notifications` showed the corporate "Tech Adivas" page title and had no navigation. Now has an ADIVAS title, noindex and a nav bar.

**Observed, not changed:** trainers who open `/admin/*` pages see the administrator navigation links (the pages themselves are permission-gated; this is only confusing); the AI tutor, mock interview and e-mail paths were verified only in their "switched off" state because no provider is configured; the page "Loading…" states appear briefly before data arrives.

## GCP deployment (12 October 2026)
Deployed to `tech-adivas` / `asia-south2`: image built with Cloud Build, migrations 002-015 applied by the migration job, new revision `adivas-education-00008-cos` serving 100% (still private behind IAP), uploads bucket and two new secrets created, in-cloud smoke test passed. See `09-GCP-DEPLOYMENT-RECORD.md` for details, rollback and the decisions still needed (Cloud SQL free-trial instance, public access, scheduler, budget).

## Scheduled jobs on GCP (12 October 2026)
Added Cloud Run jobs `adivas-school-cleanup` and `adivas-school-notify` and Cloud Scheduler triggers (daily 02:30 and hourly :10, India time) via a least-privilege `adivas-scheduler` service account. New script `gcp/scripts/scheduled-delivery.mjs` runs the app's own delivery endpoint on localhost inside the job, so IAP does not block it. Released as `release-20261012-2` (revision `adivas-education-00011-bel`). A first smoke run accidentally used the previous image; it was re-run on the correct digest and passed. A zsh quoting slip produced a broken scheduler URI; found by checking that no execution appeared, fixed, and both triggers then ran their jobs successfully.

## Cloud SQL move off the free trial (12 October 2026)
New paid instance `adivas-pg` (Enterprise, 1 vCPU / 3.75 GB, zonal, backups + point-in-time recovery, deletion protection, encrypted connections only). Data copied with the new `gcp/scripts/copy-database.mjs` (counts verified, all-or-nothing), traffic and all jobs switched, smoke and job runs passed. A first copy attempt hung because the script borrowed the only pooled connection while inside its own transaction; it timed out before committing anything and was fixed. Old instance left running for rollback.

## Site made public (12 October 2026)
IAP removed and anonymous access enabled on `adivas-education`; global HTTPS load balancer, managed certificate, HTTP redirect and Cloud Armor throttle built for `school.techadivas.com` (certificate waits for a DNS A record to `35.241.9.139`). Pre-launch checks of the public surface found `robots.txt`/`sitemap.xml` baked with `http://localhost:3000`; fixed by rendering both on request, released as `release-20261012-3` (revision `adivas-education-00018-dad`) after canary, same-digest smoke test and traffic switch.

## Budget alert (12 October 2026)
Enabled the Billing Budgets API and created a monthly budget of ₹10,000 with actual-spend alerts at 50/80/100/120% and a forecast alert at 100%.

## Brand, UI design system and corporate website (12 October 2026)

**Logo:** the supplied "TA" monogram is now used everywhere: favicon and apple icon (`app/icon.png`, `app/apple-icon.png`), the school header and footer, the corporate header and footer, the sign-in page and the new app bar. Assets (tile at 96/192/512 px and transparent white/red/ink marks) are in `public/brand/`. The brand red is now the logo's own red `#DA0202` across every stylesheet (three different reds were in use before); a test fails if an old red returns.

**Signed-in workspaces:** a shared app bar (`app/app-bar.tsx`, links in `lib/nav.ts`) replaces the wrapping row of pill links: logo, workspace name, role-aware tabs, notification bell with count, and an account menu with sign out. It is used by learner, trainer, parent, staff, notification and quiz pages, and replaces the older administrator console's own top bar. A new design layer (`app/portal.css`) gives consistent page frames, headings, cards, forms (stacked labels, 44 px controls, focus rings), buttons, tables (framed, scroll safely on phones), tabs, badges, messages and empty states. The learner dashboard gained a greeting and four summary tiles; the trainer home was rebuilt (summary tiles, review callout, batch cards); notifications were redesigned; the content studio editor is full width.

**Public pages:** the course page no longer has a large blank block (the enquiry form moved under the description, the summary card is sticky, breadcrumb shows the short course name); the placements, certificate-verification and shared-passport pages got proper typography; the Skill Challenge got spacing and a visible selected state (its selected colour variable was undefined outside the home page, so selections were never highlighted before).

**Corporate website (`/`, `/services`, `/contact`):** rebuilt in a premium corporate style in `app/corp.tsx`, `app/corp-chrome.tsx`, `app/corp.css`: sticky header with logo lockup and mobile menu, hero with the brand sculpture, principles bar, three expertise cards, dark delivery-process section, AI section with the brand illustration, solutions grid, leadership card, link to ADIVAS School, red call-to-action band and a four-column footer. All words come from the existing site; no clients, numbers or testimonials were invented. The enquiry form is unchanged in behaviour.

**Testing support:** `npm run demo` starts a populated local site with one account per role and writes `.local/test-credentials.md`; `npm run totp -- <email>` prints an authenticator code; see `10-LOCAL-TESTING.md`.

**Verified:** tsc, 243 unit tests (4 new for navigation, brand assets and the single brand red), browser review of public, learner, trainer, parent and administrator pages at desktop and phone widths. **Not done:** these changes are not deployed to the live site yet; the corporate site is not live at techadivas.com (it still needs its own Cloud Run service and DNS).

## Release 5 to production (12 October 2026)
New logo, design system and portal UI released as `release-20261012-5` (revision `adivas-education-00022-pir`). The deploy re-enabled IAP by itself and briefly made the public site private; fixed within minutes and documented in `09-GCP-DEPLOYMENT-RECORD.md`. `.local` added to `.dockerignore` so demo credentials are never uploaded.

## Premium restyle and domain go-live (12 October 2026)
Corporate site and school home restyled after feedback that they felt spacious and not premium (dark hero, serif headings, facts band, compact sections). Released as `release-20261012-6`. The custom domain went live after fixing the load balancer backend, and Cloud Run ingress was restricted to the load balancer. See `09-GCP-DEPLOYMENT-RECORD.md`.

## Corporate website live infrastructure and spacing pass (12 October 2026)
Deployed `adivas-engineering` with its own database and load-balancer routing for techadivas.com and www.techadivas.com; added `app/rhythm.css` so spacing, widths and alignment are consistent across all public pages. Released as `release-20261012-7`.


## Release 8 (deployed 2026-10-12): invitations, outbox, SMTP, network hero, recommendations
- Image `release-20261012-8` (sha256:82cd3ab5…). Migrations 016 and 017 applied to both databases after an on-demand Cloud SQL backup. Canary, then smoke jobs on the same digest (school and corporate) passed, then 100% traffic: adivas-education-00033-mug, adivas-engineering-00002-buk.
- **Rollback:** `gcloud run services update-traffic adivas-education --region asia-south2 --to-revisions adivas-education-00030-hiv=100` and `... adivas-engineering --to-revisions adivas-engineering-00001-tj7=100` (the migrations are additive, so the older code still runs on the new schema).
- Email is still not sending: no MAIL_PROVIDER is configured in production.
- Unified "Login / Portal", invitation-based onboarding, email outbox with retries, SMTP provider, public contact address contact@techadivas.com.
- Corporate hero replaced by the AI Intelligence Network (SVG), plus a mobile menu overflow fix.
- "Recommended for you" on the learner dashboard with staff-editable rules; learner interests; unlimited daily-practice quizzes; entitlements interface.
- See 11-STABILITY-REPORT.md for what is verified and what is blocked.

## Release 9 (2026-10-12): email through the Gmail API
- Image `release-20261012-9`; no new migrations. Live: adivas-education-00036-qol, adivas-engineering-00005-yuv. Rollback: 00033-mug / 00002-buk.
- Provider `MAIL_PROVIDER=gmail`: service account `adivas-mailer` (no key file) with domain-wide delegation, scope `gmail.send` only, signs a short-lived token for contact@techadivas.com through the IAM Credentials API. The two app service accounts hold Token Creator on it. Reason: app passwords are not offered for contact@techadivas.com.
- Verified: a real message sent as contact@techadivas.com reached an external Gmail inbox with SPF and DKIM PASS. **Not yet verified:** DMARC (the `_dmarc` TXT record was entered with the wrong host name and still does not resolve), and sending through the application's own code path in production (the proof used a job running the same sequence).

## Release 11 (2026-10-12): corporate queries, career guidance, How you learn
- Image `release-20261012-11`; live: adivas-education-00039-jec, adivas-engineering-00008-soj. Rollback: 00036-qol / 00005-yuv. No new migrations.
- **Corporate queries** (`/admin/corporate-queries`): corporate enquiries read from `adivas_business` through a read-only database user (`adivas_enquiry_reader`, SELECT on `enquiries` only; password in Secret Manager `adivas-corp-reader-db`). Visible only to the account named in `CORPORATE_QUERIES_VIEWER` (m.achappan@techadivas.com) while it holds an administrator role; each view is audited. Not yet confirmed on the live site: that account must exist there.
- **Career guidance**: 26 questions per audience (school, college, working professional) in Tamil and English, scored in the browser, nothing stored or sent. Tamil wording needs native-speaker review.
- **How you learn** page; text-size button and the Leadership menu removed; duplicate "Request" button removed from course pages.

## Release 12 (canary, 2026-10-12): address, 20-question Skill Challenge, level-specific career questions
- Old SQL instance `adivas-postgres` and the unused load-balancer backend `adivas-backend` were deleted (with the user's approval). Row counts had been compared first; the instance had no backup (Free Trial instances cannot make one).
- Footers and contact pages show the full office address (231, 1st Floor, Church Road, Anna Nagar, Madurai - 625020). The Managing Director's experience is stated as 20 years.
- Skill Challenge: 20 questions per level (was 6), at least 5 diagram-based questions, easier to harder, no repeats. Subjects with few ready-made questions are topped up from the closest related subject at the same level, and the page says so.
- Career guidance: all 26 questions are now worded separately for school, college and working professional (English and Tamil), with a test that no question is identical across levels.

## Release 13 (canary, 2026-10-12): staff screens and stable local test logins
- Staff Overview rewritten: no raw role slug, role-appropriate headline and intro, "Accounts / Course programmes" for all administrator roles, and a role table that matches the real permissions. The statement that learners never receive scores or feedback was removed because it is no longer true.
- Invite form hides the administrator-level roles from people who cannot assign them.
- Each staff role lands on a page in its own navigation after sign-in: counsellor on Leads, finance on Fees, academic head on Batches.
- Local demo (`npm run demo`): every account uses one fixed password and fixed authenticator secrets, so logins do not change between restarts. Local database only; never applied to the live database.

## Release 14 (canary, 2026-10-12): corporate redesign, lead automation, security hardening
- Light premium heroes and corporate copy on both sites; management introduction; readiness assessment lead magnet (`/readiness`); Contact page rewritten; sitemap and robots now list each site's own pages (the corporate sitemap had been listing school URLs).
- Career guidance reduced to 20 questions per level. Show/hide eye on password fields.
- Course pages lead with a formal syllabus (Programme at a glance, module overview, print or save as PDF); the single enquiry form moved below the syllabus.
- Lead automation (migration 018): priority from intent, automatic assignment to the least-loaded active counsellor, notifications, response-time reminders from the scheduled job, and opt-in leads from career guidance, the Skill Challenge and the readiness assessment with a short context summary.
- Security: five-session cap, extra browser security headers, sign-in bucket no longer lets one attacker lock everyone out. See 12-SECURITY-AND-SESSION-REVIEW.md for the open items (including the recommended Cloud Armor rule).

## Release 15 (canary, 2026-10-12): SEO foundation
See 13-SEO.md. Canonical URLs, unique metadata, generated share images, structured data, per-site robots and sitemap, and a permanent redirect from techadivas.com to www.techadivas.com.

## Release 16 (live, 2026-10-13)
Fix for release 15: pages were pre-built with the build-time address, so canonical links and share images said http://localhost:3000. Pages now render at request time. Live: adivas-education-00047-xud, adivas-engineering-00016-cag. Releases 14 and 15 (corporate redesign, lead automation, security hardening, SEO) are included. Verified on the public domains: canonical links, share images, structured data, apex-to-www redirect, sitemaps.

## Release 17 (canary, 2026-10-13)
- Minimum password length reduced from 12 to 8 characters (maximum 128) with a blocklist of very common passwords (including the local demo password), defined once in `lib/passwords.ts` and applied to sign-up from invitations, resets and password changes. Privileged accounts remain protected by authenticator codes and sign-in rate limits.
- Privacy notice available inside the portal at /learn/privacy (same content as the public page), so signed-in people keep their navigation.

## Release 18 (live, 2026-10-13): sign-in redesign, workspace polish, two-step sign-in switched off
- New corporate sign-in, password-reset and password-setup screens. Authenticator set-up now uses a scannable QR code (with a manual key fallback, copy/download of recovery codes).
- **Two-step sign-in is off by default** (email and password only). It is behind `MFA_REQUIRED=1`; the QR flow, enrolment and code checks remain in the code and tests.
- Staff workspace: scrollable tab bar with arrows, compact multi-column forms, no double borders, tables that scroll, fixed notification badge, administration panel labelled, role table no longer clipped.
- School home: "Where to start" section replaces the quick finder; link labels fixed; light hero path moved clear of the statistics; footer links updated.
- Header no longer makes failing requests for signed-out visitors. Leads page asks for counsellors only if the person may assign.
- Test tooling: `npm run ui-audit` (every screen, every role, desktop and phone), `scripts/ui-slices.mjs`, `scripts/ui-flows.mjs`, `scripts/ui-flows-staff.mjs`, `scripts/ui-flow-mfa.mjs` (run the demo with MFA_REQUIRED=1 for the last).

## Release 19 (live, 2026-10-13): quiz assignment
- **Who does what.** The academic head and administrators own the question bank and quiz authoring (questions, pool, pass mark, attempts, time limit, approval, publishing). Trainers still draft questions and edit content, and now see approved questions and published quizzes for their own courses, but can no longer create, pool or publish quizzes (permission `quizzes.manage` replaced by `quizzes.assign`).
- **Trainers assign.** New Trainer page "Quizzes": pick one of your batches, choose a published quiz of that course, optionally set when it opens and closes and an "only after the learner completes week N" gate, then assign. Learners in the batch are notified. A trainer can cancel an assignment and release results for their own assignment only.
- **Learners.** A weekly, module, mid-course or final quiz appears only when assigned to the learner's batch (inside its window and, if set, after the week is complete). Practice and diagnostic quizzes with no assignment stay open to all enrolled learners. The quiz list shows the closing time.
- **Database.** Migration 019 adds `quiz_assignments` and `quiz_attempts.assignment_id` / `window_closes`. Additive; applied to both databases at release.
- **Also in this release:** clear "not assigned to any course yet" messages on the trainer Assignments and Question bank pages (the empty dropdown seen on the live test trainer).
- **Tests:** 302 unit (new `tests/quiz-assign.test.mjs`, 9 cases), 433 end to end.

## Release 19 addition: verified contact details after Skill Challenge and Career Guidance
- The "talk to a counsellor" form shown after both tools now asks for name, mobile, email, school/college/organisation and place. The email must be proven with a 6-digit code (valid 10 minutes, 5 tries, 5 codes an hour per address); only then can the form be sent. The proof is a single-use token tied to that address and expires after 30 minutes.
- **Phone is not verified.** No SMS or WhatsApp provider is connected; the number is format-checked only, stored with `phone_verified = 0`, and counsellors see "phone not verified". `phoneVerificationEnabled()` in `lib/verify.ts` is the switch for a provider later.
- Migration 020 adds `contact_verifications` and `leads.organisation`, `email_verified`, `phone_verified`. The leads page shows organisation, place and verification status.
- A request sent straight to the API without a token is still accepted as before, stored as "not verified" (the generic contact forms are unchanged); a wrong or reused token is refused.
- Tests: 310 unit (new `tests/verify.test.mjs`), 439 end to end.

## Release 20 (live, 2026-10-13): learner curriculum and marks, question and quiz authoring, field validation
- **Learner dashboard.** "My curriculum" lists every week of each enrolled course with its status (completed, open now, opens later) and the topics of weeks that have opened. "My assessment results" summarises the quiz average, quizzes passed and assignment average. New **Results** page (`/learn/results`, in the learner navigation) shows every quiz mark (best attempt, pass or not, attempts) and every assignment mark, course by course. A quiz mark appears only once its results are released; a mark held back never reaches the browser.
- **Question bank.** The Question bank page now has a real authoring form ("Write a new question") for all four question types (single answer, several answers, put in order, match the pairs), English and Tamil side by side, with a specific message beside each field. Drafts go through the same review: a different person approves. Imported AI-assisted drafts are unchanged.
- **Quiz builder.** Create a quiz with validated fields (title, kind, week, level, time, questions per attempt, attempts, pass mark, results release, opens and closes). The question picker shows each question's text, pre-selects the saved pool, and has Select all and Clear. The creator sees "waiting for a different reviewer" instead of an Approve button; publishing is a separate step; trainers then assign the published quiz to their batches.
- **Learners** are asked to confirm submitting a quiz with unanswered questions, with the count.
- **Field validation (one shared rule set, `lib/validate.ts`).** Used by the server and by the forms: names (letters, spaces, full stop, apostrophe, hyphen; Tamil supported), email (strict format), Indian mobile (10 digits starting 6 to 9, optional +91) or international number, place and organisation, lines and paragraphs with min and max length that are **rejected, never silently cut**, whole numbers in range, choices, codes, https links and dates. Applied to: counsellor form, contact form, readiness form, account invitation and legacy account create/update, leads, enquiries, quizzes, questions, assignments, batches, rooms, class times, holidays, placement employers and openings, guardians, certificates, studio sources and notes, and the legacy assessment screens. Errors name the field (`fields` in the 400 response) and the forms show them beside the input.
- **Hardening found by an audit of every write endpoint.** Control characters (including NUL, which made the database refuse a row and returned a server error) are refused in every request body. Database errors caused by input now return 400, 404 or 409 instead of 503. Times and numbers stored as 64-bit values are range-checked (an absurd value used to be stored and then break every later read of that table). Lead follow-up no longer clears when omitted; a status-only update keeps it. Batch status cannot go backwards; transfers into a closed batch are refused; duplicate batch codes and room names are caught regardless of case; a second unpaid invoice for the same learner and course is refused; the studio no longer crashes on a malformed content body; certificates refuse an unknown course.
- **Layout.** The Recommendations rules table scrolls on phones; course titles in the catalogue meet the minimum tap size.
- **Tests.** 338 unit (new: `validate`, `hardening`, `results`, `quiz-assign`, `verify`) and 448 end to end. `npm`-free browser flows: `scripts/ui-flow-lms.mjs` (author, review, quiz, publish, assign, learner takes it, marks and curriculum), `scripts/ui-flows.mjs` (now including the verified counsellor form), `scripts/ui-audit.mjs` (every screen, every role, desktop and phone: no findings other than the intended 403 on Corporate queries for a non-viewer).
- **Not changed, and worth knowing.** Quiz questions must exist and be approved before a quiz can be built: on a fresh database the question bank is empty until the drafted questions are imported (`scripts/import-questions.mjs`) and approved. Diagram questions can be imported but not authored in the form. A trainer's weekly-quiz assignment still needs a published quiz from the academic team.

## Release 21 (live, 2026-10-13): consistent sessions, 20-question quizzes, bulk import, announcements, exports, privacy
- **Consistent sign-in state everywhere.** The public site's header now knows who is signed in: a signed-in person sees "My workspace" and "Sign out" instead of "Login / Portal", and "Sign in" for someone who is not. Choosing "Sign in" always shows the sign-in form; "My workspace" always opens the person's own home. The logo inside a workspace goes to that workspace's home. A sign-in link on a workspace page remembers the page (`/learn?next=…`); after signing in the person returns to it. Only safe same-site pages their role may open are honoured, so a crafted link cannot send anyone to another site or to a page for a different role (`safeNext` in `lib/nav.ts`, tested).
- **Every quiz has exactly 20 questions** per attempt (`quizQuestions()` in `lib/quiz.ts`). The question bank can hold any number; a quiz draws 20 at random from at least 20 chosen questions. The skill challenge and career guidance were already 20. Older quizzes set to another size cannot be sent for review or published. The old five-question "Weekly checkpoints" tab (superseded by quizzes) is removed from the learner navigation.
- **Bulk import of questions with answers** (Question bank page): download a CSV template (one worked example of each question type), fill it in English and Tamil with the answer column (number or letter, `1,3` for several, `left => right` pairs), upload it. The file is checked first and every problem is listed by row; only then are the valid rows saved as drafts (a different person approves, as always). Questions already in the bank are skipped, so the same file twice adds nothing. A JSON file is also accepted. Up to 300 questions per file.
- **Bulk account invitations** (Administration, Bulk accounts): a CSV of name, email, phone, place, role and audience; checked first, then each valid person gets their own single-use invitation email. Up to 100 per file; links are never shown in the browser.
- **Announcements.** Trainers write to their batches, operations staff to any batch or to every learner. Learners see them on the dashboard and get a notification; removal is a soft delete (audited). New permission `announcements.post`.
- **CSV exports** for staff: batch roster (with attendance %), attendance, results (best quiz attempt and latest assignment per learner) and leads. Access follows the screens (a trainer exports only their own batches); every export is audited; cells starting with = + - @ are neutralised so a spreadsheet cannot run them.
- **Privacy self-service** (My profile): update phone and place; download all data held about you (JSON, never password material); request erasure. An administrator reviews requests (Administration, Data requests); completing one **anonymises** the account (name, contact details, sign-in material, conversations, mock interviews, placement profile, stored files and matching leads are removed or blanked) while certificates, fee records, attendance and marks remain without the person's details. Another administrator must handle an administrator's own request.
- **Database:** migrations 021 (announcements) and 022 (data requests). The image now also carries the `scripts/` and `content/` folders so one-off jobs such as the question import can run from it.
- **Live content:** 41 drafted questions were imported into the live bank for Computer Basics (12), Tally Prime and GST (13) and Business Accounting (16), as drafts awaiting two different people to review.
- **Tests:** 366 unit and 477 end to end; the real-browser flow (`scripts/ui-flow-lms.mjs`) covers authoring, a 20-question quiz taken by a learner, the session navigation, announcements, CSV import and bulk accounts.
- **Not built, and why:** online fee payment (needs a payment-gateway account and its onboarding), the AI mock interview and AI tutor (built and tested but switched off until an AI provider key is configured), uptime and error alerting (none exists yet; needs a notification email chosen), and the legal pages Terms of Use and Refund policy (the institute's own wording is needed; nothing has been invented).

## Release 21 addition: the 2026 curriculum for Computer Basics, TallyPrime and GST, and Business Accounting
- The three courses now follow the institute's curriculum document (`Adivas_Computer_Tally_GST_Business_Accounting_Curriculum_2026.docx`), loaded by `scripts/build-curriculum.mjs` from the document's own text (not paraphrased): 12 modules for Computer Basics (60 hours), 12 for TallyPrime and GST (100 hours) and those plus B01 to B08 for Business Accounting (180 hours). Each week carries its modules' hours, topics, practical work and evidence of learning; outcomes, tools, prerequisites, assessment structure and marking criteria, and a capstone or portfolio project come from the document. Content stays **draft** for academic review in the content studio.
- **Lengths changed** to match the document's guided hours at five days a week of two-hour sessions: Computer Basics 6 weeks (was 4, 30 hours), TallyPrime and GST 10 weeks (was 8, 96 hours), Business Accounting 18 weeks (was 16, 192 hours). The public course pages show the new durations after deployment. Migration 023 updates the three course rows; enrolments, progress and fees are unaffected.
- Trainer guidance that has no place in learner content (GST teaching controls, TDS form mapping, delivery schedule and lab preparation) is kept in `14-CURRICULUM-2026-TRAINER-GUIDANCE.md`.
- **Known mismatch:** the 12 to 16 drafted questions per course (and the 41 already imported into the live bank as drafts) were written against the earlier outline; their `week` tags and topics should be reviewed against the new plan before they are approved. Lessons and sample items from the earlier draft are kept.

## Release 22 (live, 2026-10-13): AI question generator, practical labs, AI usage, monitoring
- **AI question generator** (Question bank, "Generate questions with AI"): choose week, topic, objectives, level, difficulty, type (single, several, ordering, matching) and count (1 to 10); the AI proposes bilingual (English and Tamil) questions grounded in the course's approved content; each candidate must pass the same quality gate as a hand-written question and is checked for repeats against the bank; you review, optionally edit in the question form, and save as **drafts** marked AI-assisted. A different person approves, as always; nothing is published automatically and the AI's answer key is labelled as a proposal. Limits: 20 generations a person a day (`AI_GENERATIONS_PER_DAY`) and a monthly token budget (`AI_MONTHLY_TOKEN_BUDGET`). Switched off, with a clear message, until a provider key is configured (see `15-AI-SETUP-GUIDE.md`).
- **AI usage records and budget** (`ai_usage`, Administration, AI usage): every tutor, mock-interview and generator call is recorded with feature, model and tokens (from the provider's response); cost appears only when token prices are set; the monthly budget stops all AI use when reached.
- **Practical labs**: an assignment of type "Practical lab" has a lab area, the task, an expected outcome, exercise files learners can download (uploaded as course teaching files, so only enrolled learners and the course's trainers can open them), and 1 to 8 skills. Learners submit evidence (text and files, resubmission allowed) as for any assignment; the trainer reviews with a rubric, and on accepting can verify skills from the lab's own list. Each verification records the learner, the lab, who verified and when (`competency_records`). Verified skills show on the learner's Results and on the trainer's view of the learner. Migration 024.
- **Monitoring** (Google Cloud, created 2026-10-13): notification channel ITSupport@techadivas.com (Google sends a verification email to that address; open it once), uptime checks for school.techadivas.com and www.techadivas.com every 5 minutes, and alerts for either site down, Cloud Run 5xx errors, Cloud SQL CPU above 80% and disk above 85%, and failed Cloud Run jobs.
- **Tests:** 378 unit, 494 end to end; the browser flow now covers the lab from creation to a verified skill and the AI panel's switched-off state.
- **Not built:** automatic checking of the AI's answer key beyond the structural gate (a reviewer must confirm answers), sandboxed code execution for programming labs (labs take evidence: files, links, text), and Tally/Excel exercise auto-marking.

## Release 23 (built and tested locally, not yet deployed): staff workspace frame, account validation, company-email rule
- **One persistent left navigation for all staff pages** (`app/staff-shell.tsx`, `lib/nav.ts` `staffGroups`): grouped (Workspace, Admissions, Teaching, Records, Finance, Administration), role-aware, current page highlighted, and it no longer disappears when you move between sections. The old top tab bar is gone for staff. Administration sections (Accounts, Access assignments, Weekly papers, Private reports, Audit and enquiries) are real addresses (`/admin?tab=accounts`). On phones the menu opens from a button. Trainers get the same frame with only their destinations.
- **Calmer forms:** neutral borders and a grey focus ring instead of red outlines; red is kept for the brand mark, the current menu item, primary buttons and genuine errors. Every staff form now shows validation messages beside the field (shared behaviour for browser validation, and explicit rules on the Accounts forms).
- **Accounts:** a rewritten, validated Invite and Edit form (name, email, phone, place, role, pathway). The role is now labelled **Academic head** (was "Academic administrator"). **Staff accounts must use a company email address** (default \`techadivas.com\`; \`STAFF_EMAIL_DOMAINS\` lists more); learners and parents may use any address. Enforced on invitation, bulk invitation, account creation and edit, and shown beside the email field. Account APIs now return which field is at fault.
- **Test accounts created on the live site** (2026-10-13, by a one-off job, audit actor \`maintenance-job\`): learner@, trainer@, parent@, counsellor@, finance@, academic@ and institute@techadivas.com (Institute administrator), all with the shared test password the institute chose. The learner is enrolled in Computer Basics in batch CB-TEST-2 with the test trainer, and the parent is linked to the learner. admin@techadivas.com already existed (the owner account) and was not changed. **These weak shared credentials must be disabled or have their passwords changed once testing ends.**
- **Tests:** 388 unit, 501 end to end, and a new browser script \`scripts/ui-flow-shell.mjs\` (navigation persistence, validation, role list, focus styling, phone menu, trainer view).

## Release 23 addition (local, not deployed): one design system across every role
- **Frame:** learners, parents and all staff roles share the persistent left-menu workspace frame (`WorkspaceShell`, `lib/nav.ts` groups per role). Quiz attempts hide it (focus mode).
- **Design system:** `app/ds.tsx` and `app/ds.css` (PageHeader, Card, Stat, Chip, Ring, Spark, Bars, Stepper, Empty, NextStep). A polish layer in `ds.css` brings the older pages (forms, tables, buttons, headings) to the same look.
- **New screens:** learner journey dashboard; trainer "Today" cockpit; counsellor/admin leads pipeline (board and list, funnel, follow-ups due); finance fee dashboard with proposal deltas; administrator and academic head institute summary (learners, batches, 30-day attendance and quiz average, weekly activity, enrolments by course, admissions funnel, question bank status); parent family view; restyled assignments, quizzes, results.
- **New API:** `GET /api/ops?op=insights` (permission `batches.manage`, so administrators and the academic head only; counts only, no personal details). Needs no database change.
- **Verified:** type-check clean; 389 unit and 505 end-to-end tests pass; browser flows (learner, staff, shell) pass; the screen audit at desktop and phone width reports no layout problems (the only remaining note is an expected 403 for the corporate-queries page on the school site). Not verified: real-device testing, screen-reader testing, the corporate site pages.

## Release 23 addition (local, not deployed): staff-only fees on public pages, several roles per staff account
- **Fees on the public site:** public pages still carry no fee data. A signed-in person who may see fees (administrators, finance, counsellors with the quote grant) now sees "Staff view: ₹…" on the course list and course pages. It is fetched after the page loads from `GET /api/fees?op=staff-notes` (one audited request per page); everyone else receives an empty list.
- **Several roles:** migration `025_multiple_roles.sql` adds `user_roles` and `sessions.active_role`. Only a super administrator, acting as one, can give a staff account extra roles (Accounts, "Roles" button; a super administrator may include themselves). The person chooses a role from the account menu ("Act as"); access never combines: while acting as a trainer they have exactly a trainer's access, and role changes need the super administrator role to be active. Switches and grants are audited. Extra roles are staff roles other than super administrator; learner and parent accounts cannot hold them.
- **Needs a database migration on deploy** (additive: one table, one column).
- **Verified locally:** 389 unit and 525 end-to-end tests pass (including 20 for roles and fee notes); the menu and the fee note were checked in a real browser. Known limit: automatic counsellor assignment of new leads looks at the main role only, so an account whose extra role is counsellor is not given leads automatically.

## Release 23 addition (local, not deployed): "Lines" theme for the school website
- **Concept:** the curriculum is a transit network. Each of the nine subjects is a coloured line (`lib/lines.ts`), each programme a station, lowest level first; a small train rides each line. A nine-colour stripe under the header and above the footer is the signature. Dark "night" hero and bands, warm paper pages, mono labels, one large Tamil letter (அ) behind the headline, boarding-pass style weekly rhythm (English with Tamil), ticket-style entry cards.
- **Files:** `app/lines.css` (replaces the earlier `genz.css` experiment), `app/line-map.tsx` (the map, from real catalogue data), `lib/lines.ts`, `app/school-home.tsx` (new markup), line colour and code on catalogue cards and course page headers, fonts Bricolage Grotesque and IBM Plex Mono (self-hosted at build).
- **Copy:** all claims are the ones the site already made; the headline is a tagline ("Pick a line. Ride it to a skill you can prove."), the counts are real. Needs your approval of the wording.
- **Behaviour:** the map is real links (keyboard and screen-reader friendly, names always in the page text); on phones each line scrolls sideways; animation stops for `prefers-reduced-motion`. Staff, learner, parent workspaces and the corporate site are unchanged.
- **Rollback:** remove the `lines.css` import in `app/layout.tsx` and restore `app/school-home.tsx` from git.
- **Verified:** type-check, 389 unit tests, screen audit of 38 public screens at desktop and phone width (no findings), visual check of home, catalogue, course page and phone width. Not verified: real phones, screen readers, the full end-to-end suite after this change.

## Release 23 addition (local, not deployed): review pass (UI and functionality)
- **Added:** branded not-found and error pages for both websites (`app/not-found.tsx`, `error.tsx`, `global-error.tsx`); counselling notes on leads (`POST /api/leads action=note`, `GET ?op=notes`, uses the existing `lead_followups` table, no migration); Accounts search and role/status filters; batch list first with creation forms folded away.
- **Fixed:** low-contrast text on the dark header and footer and on course-page labels; empty-state headings are now real headings; login field focus ring is neutral; staff-only fee note is requested only for signed-in roles that may see fees, and audited at most once per ten minutes per person; phone stat cards in two columns; a hydration error the screen audit caught in my own batches change.
- **Tools:** `scripts/a11y-lite.mjs` (names, headings, landmarks, duplicate ids, contrast) alongside the screen audit.
- **Verified:** type-check; 389 unit and 530 end-to-end tests; learner, staff and shell browser flows; screen audit of admin, visitor, counsellor; 71 internal pages crawled with no broken link. The a11y script's remaining notes are false positives (text on gradient backgrounds, decorative numerals).
- **Known gaps (need decisions, not built):** invoices have no screen for finance or learners and cannot be marked paid, cancelled or receipted; payment gateway and instalments; Terms and Refund pages; recruiter role; resume builder; sandboxed code execution; public pages are sent `no-cache`; no dark mode; no staff global search or breadcrumbs.

## Release 23 addition (local, not deployed): engineering site refresh, caching, workspace search, dark theme, resume builder, recruiter accounts
- **Tech Adivas site:** new privacy notice at `/privacy` (what the two forms collect, who sees it, cookies, retention, rights), linked from the footer and the sitemap; "blueprint" refresh in `app/corp-refresh.css` (drawing-paper grid with registration marks, mono section marks § 01, one dark delivery section, spec-sheet cards); hero buttons side by side. The corporate site stays light only.
- **Learner privacy notice rewritten** (`app/privacy-content.tsx`) to match what the platform really does: AI tutor and interviews (deleted after 90 days), placement and employers, resume, passport links, parents, rights and cookies. **Needs the institute's review before it goes live.**
- **Caching:** public marketing pages are sent `public, max-age=0, s-maxage=120, stale-while-revalidate=300` (list in `next.config.mjs`); browsers always revalidate, personal pages stay `no-store`. Verified in a production build (`DEMO_PROD=1 npm run demo`). It only helps when a shared cache such as Cloud CDN sits in front; enabling Cloud CDN is billable and not done.
- **Workspace search and breadcrumbs:** Ctrl/Cmd+K or "/" opens a role-aware search of pages and shortcuts; "Workspace › Section › Page" trail on inner pages; remaining admin and trainer pages use the shared page header.
- **Lead follow-up dates** are now India calendar days (start of day IST), shown the same for every viewer.
- **Dark theme** for the school website, sign-in pages and all workspaces: system default, Light/Dark/Match-device choice in the account menu, a sun/moon button on the school header. `app/dark.css` is generated from the light stylesheets (`node scripts/build-dark.mjs`; rerun after changing any light CSS) and `app/dark-hand.css` holds the hand-made rules. Corporate pages are never dark.
- **Resume builder** (`/learn/resume`, migration 026): learners write headline, summary, education, experience, skills, languages and links; certificates and trainer-verified skills are read live and cannot be edited; printable as PDF; included in the data export and removed on erasure.
- **Recruiter accounts** (migration 027): an employer's own sign-in, linked to one employer by staff when inviting. A recruiter sees that employer's openings and only the people who applied; never School-pathway learners; email and phone only if the learner ticked "share" on that application; can move an application to shortlisted, interview, offered or rejected (staff record "joined"). No access to any institute data. Staff still create employers and openings.
- **Not built:** sandboxed code execution (needs an isolated runner service with limits; see the report), Cloud CDN, real-device and screen-reader testing.
- **Verified:** type-check; 397 unit and 554 end-to-end tests; production build succeeds; cache headers checked against that build; public pages carry no fee data (built-output test); dark-theme contrast checked across all roles with `scripts/a11y-lite.mjs` (set `DARK=1`).

## Release 23 addition (local, not deployed): the 2026 course question banks
- **Source:** `All_Course_Question_Banks_2026` (1,000 unique bilingual single-answer questions; Computer Basics 200, TallyPrime + GST 400, Business Accounting 800 of which 400 are the shared Tally questions). `scripts/build-question-banks.mjs <folder>` converts it to `content/question-banks/<course>.json` (module code to teaching week from each curriculum; level College; shared questions repeated per course as `<course>:<bank id>`). Result: 200 + 399 + 799 = 1,398 questions. Two were left out (TPGST-2026-0299 in both courses): its Tamil explanation contains no Tamil text, which the platform's quality gate requires; fix it in the source and rebuild.
- **Import:** `node scripts/import-question-bank.mjs [course]` adds them as **unapproved AI-assisted drafts**; repeatable (skips existing ids and questions already in the course bank); `DRY_RUN=1` counts only. Nothing reaches a learner until a different academic reviewer approves each question. The files say all items are "machine validated, pending trainer review"; native Tamil review and statutory checks are still to be done by the institute.
- **Case groups (migration 028):** numerical questions that share a case carry a case group. An attempt draws at most one question per case, and a quiz pool must offer at least 20 independent cases/questions, as the bank's guide requires.
- **Bug fixed:** the question quality gate rejected any question whose fourth or fifth option was shorter than 3 or 4 characters (for example "To", "33"), because of an array-callback slip. It affected hand-written and imported questions.
- **Not carried over:** per-option feedback text, the 10+10 practical tasks, mock-exam manifests and answer keys (the platform builds quizzes from the bank itself; practical briefs can be added as labs).
- **Live import waits for the release 23 deploy** (migration 028 must exist first).
- **Verified:** all 1,398 pass the quality gate; 399 unit tests plus new bank tests; 557 end-to-end tests including a repeatable import.

## Release 23 deploy record (prepared 2026-10-13; LIVE since approval on 2026-10-13)
Backup (Cloud SQL on-demand) then image `release-20261013-25` (sha256:491dcd8bfd90207eb2a2e66959f42532384f371ac14932796a879d2607fcb932), all seven jobs updated, migrations 025 to 028 applied to both databases, canaries `adivas-education-00063-zal` and `adivas-engineering-00032-qep` with no traffic, school and corporate smoke jobs passed on that digest. Rollback targets are the current live revisions `adivas-education-00061-xoh` and `adivas-engineering-00030-gur`; the migrations are additive and the previous release runs against the migrated databases.

## Release 24 (local, not deployed): QA review fixes and a screen-by-screen UI pass
- **QA list (AQA-001 to 015):** DOAS renamed "Diploma in Office Automation & Accounting Software" (it was a duplicate of DAS); "1 week" singular everywhere; student-facing titles lose the "Basics - ", "Office - " and "Python foundation - " prefixes (Python is now "Python Programming Foundation"); the home statistics no longer carry hidden "PLATFORM n" labels that merged with the numbers; the career guide quotes one time estimate (about 8 minutes, English and Tamil); the "skill-level tracking is being added" statement now describes the live Skill Passport; spam-trap fields are invisible, unreachable and unlabelled on all three public forms; /learn shows a clear message, a JavaScript notice and a reload hint instead of an open-ended "Opening your learning space"; sign-in now says what is missing next to each field. Left for the institute: the "draft, awaiting academic review" wording on syllabi and the homepage (AQA-007, 013 are true statements until the curriculum is approved) and the "20 years" biography line (AQA-012).
- **Interactive checks added:** `scripts/ui-flow-public.mjs` drives the readiness assessment (low, high and mixed answers, results, follow-up and consent), both contact forms, the Skill Challenge in English and Tamil, the career guide and sign-in in a real browser; unit tests cover all 27 level and subject combinations in both languages and representative readiness answer patterns (AQA-014, 015).
- **UI pass:** public secondary pages (career, how you learn, placements, privacy, sample, verify) aligned to the header and restyled; signed-out visits to workspace pages now go to sign-in instead of showing an empty frame; legacy admin tabs get proper titles and page headers; forms placed in pages use a two-column grid; forms inside table cells (fees, recommendation rules) are one compact row; checkbox labels sit beside their box; learner profile, notifications and mock-interview pages tidied; the in-portal privacy page keeps the workspace frame.
- **Rule change:** placement support and employer applications are for college and professional learners; school-pathway learners see an explanation and a counsellor link (previously they could opt in but recruiters never saw them).
- **Tools:** `scripts/ui-review.mjs` (full-page screenshots of every screen per role, with alignment and overflow checks), `scripts/ui-forms.mjs` (submits every form empty and reports missing messages).

## Release 24 addition (local, not deployed): Data Analytics & Power BI course (ADV-DA-201)
- Full course built on the existing platform: 12 weeks / 90 h, 9 modules, 98 lessons, 18 labs + practical examination + capstone + viva, 250 bilingual question drafts, synthetic datasets, weighted certification policy (migration 029). See `docs/adivas/16-DATA-ANALYTICS-COURSE.md` for the design, verification and publication steps.
- Engine: per-lesson progress, weighted certification that administrators cannot override, `.pbix` uploads, assignment codes/components, studio body limit raised to 3 MB.
- Review: independent blind solving of all keys and five specialist reviews (119 findings, all resolved); two wrong Excel keys corrected.
- Bug fixed: signed-out `/admin` showed the public school header and footer inside the staff frame (now a short sign-in card); spam-trap field used an invalid React `inert` value (console error).

## Release 24 addition (local, not deployed): 2026/27 curriculum and syllabus import
- Source: `ADIVAS_2026_2027_All_55_Course_Curriculum_Syllabus.xlsx` (marked by the institute as an academic review draft), kept as `content/syllabus-source/adivas-2026-27.json`. `node scripts/import-syllabus.mjs [--check] [--include=id]` imports **curriculum and syllabus only**: modules with hours, outcomes, unit topics, weekly delivery (a week can span two modules; hours reconcile), labs and capstone, suggested assessment framework. No questions were generated or changed; existing lessons, practice questions, tools and audiences were kept.
- 51 courses imported; the previous file of each is archived in `content/archive/pre-syllabus-import/`. Four were **not** imported on purpose: `computer-basics`, `tally-prime-gst`, `business-accounting` (built from the institute's own 2026 curriculum document; question banks refer to its module codes) and `data-analytics-power-bi` (the workbook still lists the earlier 16-week plan). Use `--include=<id>` to import any of them.
- Schema: `homework` and project `extension` are optional; `syllabus` block; a disclaimer such as "no job guarantee" no longer trips the prohibited-claims check.
- Public course pages show the detailed syllabus, labs and capstone, and the suggested framework; weeks that span two modules are listed week by week.

## Release 24 addition (local, not deployed): Python Foundation name, defect fixes, design investigation
- Python course public title is **Python Foundation** (catalogue + migration 030 for the course row and stored title copies; id, slug, enrolments, batches, grades and certificates unchanged; unrelated Python courses untouched; tested).
- Fixed from the phone screenshots: oversized checkboxes and radios everywhere (global baseline in `app/premium.css`), weekday and role pickers as rows of choices, Batches status select and action buttons, scroll-shadow hint on scrollable tables, fee table cell width, forms checker no longer flags pre-filled lookup forms.
- Design investigation, three directions with a working preview and a recommendation: `docs/adivas/17-DESIGN-DIRECTIONS.md`, preview in `docs/adivas/design/preview/`. The site-wide redesign waits for approval of a direction.

## Release 24 addition (local, not deployed): approved redesign of the public school site (Hybrid direction)
- Homepage rebuilt: skill-field hero (real skill areas, pointer and keyboard), four-stage learning cards (English only, no track), Future Lab (Python, data, workflow, AI check; browser-only and labelled), subject cards, route cards; the metro-line map and rainbow palette are gone. New: Discover Your Learning Path (`/school/path`), course skill previews where a real demo fits, Career Launchpad (`/learn/launchpad`) and a card on the student dashboard, anonymous first-party counters and a website-to-admission funnel in the admin summary (migration 031), catalogue cards simplified.
- Fixes found on the way: resume preview unreadable in dark mode, header button contrast in dark mode, diagram role and logo accessible name (Lighthouse), 99 KB icon, unused font preloads.
- Measured and documented in `docs/adivas/18-DESIGN-SYSTEM.md`: desktop Lighthouse 100 on five pages, mobile accessibility 100, mobile performance 85 to 88 (target 90 not met).

## Release 24 addition: course length in months (local, not deployed)
- Course durations are shown in months using the institute's rule of four teaching weeks to a month (4 weeks = 1 month, 6 = 1.5 months, 12 = 3 months, 48 = 1 year; under four weeks stays in weeks). One helper, `durationLabel` in `lib/taxonomy.ts`, is used by the catalogue cards, course pages, search, the learning-path finder, Career Guidance (English and Tamil), the Skill Challenge roadmap, recommendations and the share image. The duration filter is worded in months (same boundaries). Fourteen catalogue entries changed text; migration 032 updates the stored course copies only where they still hold the exact old text. The numeric `weeks` field and week-by-week progress ("week 3 of 12") are unchanged. Tamil wording (மாதம் / மாதங்கள்) needs the Tamil review.

## Release 24 addition: Tamil for school students' questions only (local, not deployed)
- Tamil now appears only on questions, assessments and quizzes for **school-level** content (the question's level is School). Quiz papers, results, the Skill Challenge, Career Guidance and the course practice questions send and show Tamil only for school; college and professional learners get English alone, and their Tamil text (including diagram labels) is withheld on the server, not just hidden. The language switch appears only for school. Career Guidance's questions are bundled in the page, so for that one tool the Tamil is hidden in the interface rather than withheld.
- Authoring: the question form hides the Tamil fields unless the level is School; for any other level the Tamil slot repeats the English text, so stored questions keep their shape. Bulk import needs the Tamil columns only on School rows. Existing college/professional Tamil text in the banks is kept in the data but never shown.
- Removed Tamil from everything else: parent pages and headings (English only; the stored bilingual notices are still produced but not shown), the AI tutor (English), course-length labels, public copy (home, how-you-learn, career, challenge, page descriptions), the dashboard and showcase labels. Copy now says Tamil is for school students.
- Tests updated and added for every rule (460 unit, 544 end-to-end with two-step sign-in off).

## Release 25/26 additions (local, not deployed): curriculum rewrite, depth on course pages, hero concepts
- **Curriculum 2026 rewrite (51 programmes):** the generic template text in every weekly plan, module objective, syllabus unit, lab and capstone was replaced with specific, teachable content (author guide `content/curriculum-2026/STYLE.md`; overlays `content/curriculum-2026/<id>.json`; pipeline `scripts/curriculum/` with a lint gate and a merge that never changes weeks, hours, module order, ids, lessons or questions). Originals archived in `content/archive/pre-curriculum-2026/`. Four hand-built courses untouched. Review sheet for the academic team: `docs/adivas/19-CURRICULUM-2026-REVIEW.md`. Status remains DRAFT for academic review.
- **Course page:** the overview is now a module list with each module's topics, hours (hands-on share) and hands-on lab, plus a "What is inside" strip (topics, weekly labs, deliverables, hands-on versus explanation hours, capstone); tables stack into cards on phones; a pace line shows an intensive estimate (18 h a week) where it is genuinely quicker.
- **Benchmarks** (reference only, official pages with links): `docs/adivas/research/benchmark/` for ten representative programmes; findings summarised in the session report.
- **Hero research and concepts (previews only, site unchanged):** `docs/adivas/research/edtech-hero-patterns.md`, `docs/adivas/design/hero-concepts/` (route, circuit, ticket), `hero-v2/` (plan studio, rejected), `hero-v3/` (swipe, stories, skill tree, wrapped).

## Release 26 (local build ready; not deployed unless the user has run the deploy)
- Everything since release 25: course durations in months; Tamil for school-level questions only; "1 week" wording; migration 032; curriculum rewrite of all 51 programmes (18 also revised from the benchmark: Core Java, Python, DCA, MERN, Data Science, Cyber Security, Cloud & DevOps, Generative AI, Office skills, AutoCAD, C & C++ Foundation, Frontend with AI, Linux, Advanced Excel + Power BI, AI & ML, Advanced Java, Advanced C/C++, Complete Beginner Office); course page depth strip, module list and pace line; new homepage hero (one route shown four ways: Route, Circuit, Ticket, Projects; no combined totals); tighter, consistent spacing; content studio curriculum tools (form, upload of curriculum text or weekly-plan / syllabus CSV, downloadable templates; hours, weeks and structure never change from a file; everything stays a draft until a different reviewer approves).
- Remaining benchmark-then-revise work (33 programmes) is queued; it failed twice on the agent session limit and will resume after it resets. Plans for those programmes are already rewritten and valid; the benchmark pass only deepens them.

## Release 27 (local, not yet deployed)
- Career guidance now only in the footer menu (removed from the header and the home page).
- Skill Challenge and Career Guidance are 15 questions each (learner quizzes stay 20). Career guidance: 9 interest + 4 goal + 2 situation questions; a subject's score is the average of its questions.
- Hero: Projects tab and card now say clearly that cards swipe; picking a skill area on the Circuit lights a full path from Digital and drives the Route, Ticket and Projects tabs; "Back to my recommended route" resets.
- "Capstone" is now "portfolio project" in all learner-facing text, course content and catalogue summaries (internal ids such as the `capstone` assessment component are unchanged); migration 033 updates stored course summaries.
- Studio: sources box starts with the course's own sources, shows the required format and says which source line is incomplete.
- Public course pages no longer show the weekly plan (enrolled learners and staff preview still do).
- Signed-in header: "Sign out" no longer wraps onto two lines. Course page content uses the full width and the "at a glance" table no longer leaves gaps.
- Benchmark-revised programmes: 33 of 51 (wave 3: dim, dchnw, dacp, dpdt, dse, 2d-3d-design, soft-skills-career-development, resume-building).
- **Skill Challenge sign-up (new):** first name, last name, mobile, email, level (school / college / working), school or college name (company optional for working), place, optional comments and consent come before the questions. It saves a lead for counsellors (source `skill-challenge | <level>`), returns a signed 3-hour token, and the graded result is emailed (designed HTML + plain text, `lib/challenge-email.ts`) to the address given, with the suggested route. The address is not verified: sending is limited to 5 sign-ups per address per day and 3 result emails per address per hour. The email's From address is `MAIL_FROM` (set it to `ADIVAS School of Future Technologies <admin@techadivas.com>` and a working MAIL_PROVIDER at deploy). Privacy notice updated. `lib/mailer.ts` now accepts `html`.
- **Certificates:** `lib/certificate-pdf.ts` fills in the institute's official template (`public/brand/certificate-template.jpg`): certificate ID, date of issue, learner name, programme, training period (batch or enrolment start to the issue date), duration in months only (never hours), the Training Coordinator and Authorised Signatory signature images (`public/brand/signature-*.png`) and a small QR link to the public check page. `/api/certs?op=pdf&id=` serves it inline or as a download (owner or certificate staff only; none for a revoked certificate). New learner page `/learn/certificates` shows it in the page and offers Download PDF. New dependencies: pdf-lib, @pdf-lib/fontkit.
- **Challenge questions:** 24 new Cloud & DevOps questions (cloud-devops) and 33 new e-commerce questions (pgdecom) so both subjects fill their challenge from their own pool; same-wording questions from different courses are asked once.

## Release 28 (local, not yet deployed)
- Night mode: a chosen chip (Skill Challenge subjects, practice level buttons) keeps its coral fill with dark text (it had dark text on a dark fill); the hero ticket becomes a dark card (its text had turned light on a white card). `scripts/dark-audit.mjs` checks night-mode contrast on public and signed-in pages and was run on the pages and states listed in the change; corporate pages stay light.
- Every form: after a failed submit the page scrolls to and focuses the first field with a problem (or the first error message) (`app/form-focus.tsx`, mounted in the root layout); the Skill Challenge sign-up also says how many fields need attention next to its button.
- Hero circuit: the card under the circuit lists every stage of the path (for example Digital → Systems → Cloud) with its programmes, or says none is offered at that level. Projects: the "swipe" label and instruction are gone; the card still moves sideways and the arrow keys and buttons work (screen-reader hint kept).
- School footer: "Authorized Service Centre of TCPS IT Education Pvt Ltd" (bold, also in the home page, sign-in shell and page metadata) and "Follow Your Vision" as the last item of the bottom row.
- **Ordering questions (challenge, quizzes, practice):** drag the steps into order (mouse, finger or pen); a focusable handle also moves a step with the up and down arrow keys. `SequenceInput` in `app/question-input.tsx`.
- **Content studio:** sources are optional (a source that is given must still be a title, https link and date); a draft that cannot go for review lists every problem in a clear panel under the buttons; archived, published and other read-only versions show status, who and when, what changed, sources and a contents summary instead of an empty page.
- **Question bank:** Approve and Return show only to people who may review (academic head, administrators), and never on a question they wrote; trainers see "Waiting for the academic head to review". Weekly quizzes (with a week set) accept only approved questions from that week or earlier and never a question already used by a different week's weekly quiz; the picker hides those and says so.
- **Tally Prime + GST:** 130 new exam-style practice questions, three school, five college and five professional per week for all 10 weeks (143 in total), each tagged with its week.
- **Attendance views (new):** learners have "Attendance" (`/learn/attendance`: rate per batch, next classes, every recent class and how it was marked); trainers have `/trainer/attendance` and academic and administrative staff `/admin/attendance` (classes waiting to be marked, coming up, each batch's rate with the learners below 75%, CSV export, and a link that opens the class sheet). Marking itself is unchanged (trainer, per class).
- **Layout fixes:** appearance switch in the account menu (Auto / Light / Dark with icons); checkbox rows, profile fields, quiz builder grid, recommendation rules, holiday list, leads table, notifications page and the Skill Challenge result page now share one spacing and alignment system.

## Release 32 (LIVE 2026-10-16)
- Image `release-20261016-32` (digest sha256:c6f60b4db40e6f3b9287bffc75b836e0667ad79e060f6f9a1a516cea7a41d5d8). Live: education `adivas-education-00129-fax`, engineering `adivas-engineering-00051-ces`. Rollback: `adivas-education-00126-kis` / `adivas-engineering-00049-keq`. Backup "before release-20261016-32" taken first; migrations ran (no-op or additive).
- Fix: the "Account role" select on Invite a person (and Edit account) snapped back to Learner. The form's onInput error-clearing made a new errors object on every input event, so React re-rendered with the old role before the change event. `clear()` now returns the same object when there is no error for that field. Same fix in profile, quiz builder, AI generator, new assignment and announcements forms.
- School smoke job: removed the stale check `code.includes('Quiz assessments')` (that wording is now only in a server-rendered page); all other checks passed.

## Release 33 (LIVE 2026-10-16)
- Image `release-20261016-33` (digest sha256:f368f1661653c8a6d7fa60a980c9a3228937e47a6a15507fa8b5ddb12e252d6c). Live: education `adivas-education-00131-lag`, engineering `adivas-engineering-00053-ter`. Rollback: `adivas-education-00129-fax` / `adivas-engineering-00051-ces`. Backup "before release-20261016-33" taken first; migrations 037 and 038 applied to both databases; both smoke jobs passed. Also contains the edit/remove actions session (migration 038) and the Tally + GST questions for DAS (mapping needs academic review).
- **Batches screen redesigned** (`app/admin/batches/page.tsx`, `batches.css`): summary tiles, search and status/mode filters, one table with mode chip, trainer, seat bar and status; a Manage panel with Learners / Weekly timetable / Classes tabs; New and Edit batch in a dialog; Rooms and labs dialog (add, edit, take out of use); holidays as a compact list.
- **Edit batch** (`updateBatch`): code, mode, trainer (takes over upcoming classes), capacity (not below current learners), start date; course only while the batch has no learners or classes. **Delete batch** (`deleteBatch`, administrators only): only when the batch has no learners, attendance, held classes or assessments; otherwise the dialog offers Cancel the batch so records stay.
- **Room type "Classroom and lab"** (`both`) and **batch mode Hybrid** (room optional per class; no room = online). Migration 037. Mode names now show as Classroom / Online / Hybrid everywhere (trainer pages, learner and parent schedules), and the Classroom default is visible on the form.
- Friendly labels instead of raw values on Placements, Guardians, Data requests, Bulk accounts and the trainer dashboard; the opening form's employer list no longer picks the first employer silently.
- Home hero: the "I am a" dropdown now starts on Working professional.
- Demo seed: removed the retired written-assignment step so `npm run demo` works again.
- Tests: tests/batch-edit.test.mjs (5 new); full suite 550 pass.
- **Edit and remove actions on admin screens** (nothing with history is hard-deleted). Migration 038 (`038_withdraw_and_void.sql`, additive).
  - Placements: edit an employer's name, website, contact and notes (a publicly listed employer must be unlisted before its name or website changes); edit or delete a **draft** opening; edit or **void** an unverified placement record (the row is kept with who voided it and why; never counted publicly; a corrected record asks the learner to confirm again). Verified records are final.
  - Question bank: a draft question is edited in place (it no longer saves a copy); **Archive** retires a question (refused while a quiz under review or in use depends on it; removed from draft quiz sets). New "Archived" filter.
  - Assessments: **Edit settings** on a draft quiz (title, week, time, pass mark, attempts, results option; the week is fixed once questions are chosen); **Archive** a quiz (attempts and results kept; active batch assignments must be cancelled first). Kind, level and results option now show as words.
  - Guardians: edit the relationship and the guardian's phone and email on a live link.
  - Fees: the proposer can **withdraw** their own pending proposal (kept as withdrawn); others still approve or reject.
  - Tests: tests/admin-corrections.test.mjs (8 new); full suite 558 pass. Each action tried in `npm run demo`.
- Sign-in: if the password is accepted but the browser does not keep the session (cookies blocked, private mode), the sign-in page now says so instead of silently showing the empty form again (`app/learn/page.tsx`).
- **Errors are generic everywhere:** every failed request shows one message, "Something went wrong. Please check your details and try again." (`app/error-shield.tsx`, installed for the whole site). Invalid fields get a red outline; their specific wording is kept for screen readers only. The exact reason is logged: browser console (`[ADIVAS] request failed`) and Cloud Run logs (`api-failure` entries from `app/api/_http.ts`, portal and lms routes).
- **Mandatory fields marked with a red *** automatically for every field marked `required` (`app/form-marks.tsx`); Login, account, and profile fields marked required.
- **Login:** "Sign in securely" is now "Login"; empty email or password is outlined and stopped before sending. Account menu says "Log out".
- **Header:** logo sits next to the menu button at every width (no gap); the signed-in person's name stays visible on phones (shortened if long), role and workspace move into the account menu (`app/header.css`). Checked at 375, 768 and desktop widths: no sideways scrolling on the learner, public, and staff pages tried.
- **Button rows:** any container holding only buttons/links now wraps with an 8px gap (no more stacked buttons touching, e.g. Fees Approve/Reject); buttons inside table cells get spacing (`app/header.css`). `scripts/ui-audit.mjs` now also reports buttons that overlap or sit under 4px apart.
- **Fee schedule:** "Current approved fees" is a searchable list (course, fee, "Propose change" opens a small form for that course only), readable on phones (`app/admin/fees/fees.css`).
- **Login / reset / invitation pages on phones:** no gap under the logo or above the card. "Back to sign in" is "Back to login".
- Permission refusals show "You do not have permission to do this." (generic) so access notices still appear on Fees, Placements, Studio and similar pages.
- **Website review fixes:** "Discover your learning path" no longer asks how long you want to study; suggestions now respect prerequisites (newcomers only get beginner programmes; nobody gets more than one level above what they know — Advanced C & C++ is no longer offered to beginners; test added). Home page shows up to two real batches open for admission (status Open, seats left, starting soon) with an "Enquire about this batch" button, and still links to all programmes; the section is hidden when none is open. The school Contact page uses the shorter course enquiry form (name and mobile required; email and message optional) and passes the course/batch it came from. Call, WhatsApp and Directions buttons on the contact page and in the school footer, plus a bottom bar on phones (`app/quick-contact.tsx`, numbers in `lib/site.ts`; WhatsApp uses 79044 90016, confirmed). Course pages with a skill trial get a "Try a sample question" button at the top that opens the trial; the trial's result screen offers "Discuss this course with a counsellor", and the score is added to the enquiry.
- **Session expiry:** in any signed-in area, when the session has ended (a refused request, returning to an idle tab, or a 2-minute check) the page goes straight to the login page with "Your session has ended. Please log in again." and returns to the same page after login (`app/error-shield.tsx`).
- **Login page:** help area redesigned: a divider, "Need an account or help logging in?" with Call, WhatsApp and Email buttons, and small Learner privacy / Back to ADIVAS links.
- Login / reset pages on desktop: the red panel's logo, message and footnote form one block centred beside the card (no large empty gaps).

## Release 34 (local, not deployed)
- **One spacing system** (`app/spacing.css`, loaded last): a single scale (4/8/12/16/24/32/48px tokens `--sp-1`…`--sp-7`) applied to the recurring patterns that had drifted: course page breadcrumb → tags → title (12px, 8px), policy pages' section dividers (one even 24px band), the phone menu (compact list with separators), footer bottom row on phones (8px instead of 40px), form cards' first heading (Skill Challenge "About you": 18px to the first field), empty states (compact), and the "Coming up" card on narrow screens (icon above the text). New screens should use the tokens.
- Header on very narrow windows (≤420px): logo mark only, so the bell and account button never overlap the brand name.
- "Learner privacy" on the Login page now opens the public `/school/privacy` (the workspace copy needs a session, so signed-out visitors were bounced back to Login). Public menu "Sign in" renamed "Login".

## Release 41 (live 2026-10-18)

- Image `release-20261018-41`, revisions **adivas-education-00145-tak / adivas-engineering-00067-qor** (live). Rollback target: adivas-education-00143-neh / adivas-engineering-00065-bef (release 40). Database backup taken before the release.

- School home rebuilt AI-first: headline "Learn AI. Build your future."; "Ask ADIVAS" in the hero turns a typed goal (or one of eight shortcuts) into a three-step path of real programmes with the project you will build (`lib/genz-home.ts`, `app/genz-home.tsx`); an AI skill map (AI programmes around the centre, other subjects outside); "Try it in 60 seconds" with three real school-level questions from the course files, switchable to Tamil. Every path names a real catalogue programme (tested). Route planner, stages, Future Lab and other sections kept.

## Release 40 (live 2026-10-18)

- Image `release-20261018-40`, revisions **adivas-education-00143-neh / adivas-engineering-00065-bef** (live). Rollback target: adivas-education-00141-zab / adivas-engineering-00063-mos (release 39). Database backup taken before the release; migration 039 adds the seven proposed AI programmes.

- Fees: only Finance and the Super administrator see the Fees menu, read the schedule or approve changes. Institute and legacy administrators keep fee quotation for enquiries only. Maker-checker unchanged (a proposer never approves their own change).
- Fee schedule is a searchable table: search by name or code, subject filter, sortable columns, last updated, "Change pending" badge, clear filters.
- Placement assistance: "Placements" in the school menu, a placement section on the home page, and the placements page leads with the four-step journey (resume, mock interviews, Skill Passport, openings); the honest-figures note stays.
- Assessments consolidated: one "Assessments" menu item and a step bar (1 Questions → 2 Quizzes → 3 Assign to batches, plus Archive for older papers). Trainers land on Assign. Old addresses still work.
- Seven proposed AI programmes (migration `039_proposed_ai_kids_and_roles.sql`, drafts, no fees): AI Explorers for Kids (8–12), AI & Creative Coding for Teens (13–17), AI for Managers, AI for Finance, AI for Sales & Marketing, AI for HR, AI Agents and Automation Builder.
- AI tutor answers only questions about the learner's own course material, explained at school level (Classes 6–12 wording). Generic questions (chit-chat, news, entertainment, other homework, personal or professional advice, attempts to change its rules) get a fixed "I can only help with your course" reply without calling the AI and do not count against the daily limit; if the model judges a question out of scope its text is replaced by the same fixed reply. The tutor is now available to school learners too (default `TUTOR_AUDIENCES` is school,college,professional); the mock interview stays college and professional.
- School header: the full menu shows from 1280px wide (compact spacing up to 1599px); below that it folds into the menu button.

## Release 39 (live 2026-10-18)

- Image `release-20261018-39`, revisions **adivas-education-00141-zab / adivas-engineering-00063-mos** (live). Rollback target: adivas-education-00139-jas / adivas-engineering-00061-zoy (release 38). Database backup taken before the release.
- School home: the four stage cards have consistent inner padding (the first card's text touched its edge).
- Dark mode: the idea canvas option buttons, live preview and blueprint cards follow the dark style; one low-contrast link fixed.
- Course catalogue lists AI programmes first by default (AI & Data Science subject, then AI-titled courses); filters and search unchanged.

## Release 38 (live 2026-10-17)

- Image `release-20261017-38`, revisions **adivas-education-00139-jas / adivas-engineering-00061-zoy** (live). Rollback target: adivas-education-00137-kay / adivas-engineering-00059-nuh (release 37). Database backup taken before the release.

- Corporate website rebuilt in the "Signal" design (`app/styles/sites/signal.css`, `app/signal-client.tsx`, `app/corp.tsx`, `app/corp-chrome.tsx`): near-black canvas with one ADIVAS red accent, floating glass header, animated hero "A" made of red light threads, practice tabs, an animated "inbox to done" automation example, an industries section and a delivery rail that fills on scroll. Contact, readiness and privacy keep their forms and take the new styling.
- Repositioned around AI, digital transformation and automation: five practices (AI & generative AI, intelligent automation, digital engineering, data/analytics & cloud, cybersecurity), project delivery and dedicated teams, all industries. Search titles, descriptions and service structured data updated; contact topics match the practices.
- Fonts self-hosted in `public/fonts/signal` (Inter Tight, Instrument Serif, JetBrains Mono, OFL). Motion respects reduced-motion settings.
- Fix: corporate buttons showed dark text on red. The interim Crimson theme was replaced by Signal.

## Release 37 (live 2026-10-17)

- Image `release-20261017-37`, revisions **adivas-education-00137-kay / adivas-engineering-00059-nuh** (live). Rollback target: adivas-education-00135-xeh / adivas-engineering-00057-hos (release 36). Database backup taken before the release.

- Route planner on the home page redesigned as a clean white card: dark text, light inputs, a light tab switch; red only for the active tab and the route markers (no more red and black on blue).
- Idea canvas: the dark navy summary panel and black selected option replaced by a light card and a soft red selection.
- On blue bands, buttons are white with blue text.
- Fix: with a device in dark mode, the new theme showed light text on the cream page. The theme now applies in light mode only; dark mode uses the existing dark styles. Two dark-mode readability fixes (required star, Create quiz button).

## Releases 34–36 (live 2026-10-17)

- Release 35 (image `release-20261017-35`, revisions adivas-education-00133-haf / adivas-engineering-00055-gup) shipped everything below.
- Release 36 (image `release-20261017-36`, revisions **adivas-education-00135-xeh / adivas-engineering-00057-hos**, live): contrast fixes found on the live check. The header "Speak to ADIVAS" label is white on red again, and route details, labels and notes on the blue planner panel are readable. The logo tagline, search key hint and red-on-peach chips are darker.
- Rollback target: adivas-education-00131-lag / adivas-engineering-00053-ter (release 33). Database backups were taken before each release.

### Release 35 contents

- Theme check on every screen for every login (106 screens): remaining old colours brought onto the theme. Footer in theme ink; course enquiry, curriculum and "how you learn" panels in royal blue; older deep reds (curriculum gate, course tabs, Assessment Centre, question bank, required stars, invalid fields, Skill Passport bars) now the theme red. The curriculum gate now says "Login".
- **Bright theme is the default** on the school site and workspace (`app/styles/theme-bright.css`, modelled on the approved reference boards: cream ground, heavy tight headlines, red rounded buttons, royal-blue bands and panels, pastel cards, red ADIVAS wordmark). `?theme=classic` switches back in a browser. Corporate site unchanged.
- **Bug fix (pre-existing):** a second enquiry for the same course from someone whose email was verified failed with "Some of the details are not valid" (a millisecond timestamp compared as a 32-bit integer in `lib/leads.ts`); the enquiry was lost. Regression test added (`tests/lead-automation.test.mjs`).
- Database refusals now log their exact reason (`db-refused`, code, column, constraint) for diagnosis; people still see a generic message.
- Session expiry: "Your session has ended" appears only when the tab was signed in; a visitor who was never signed in just sees the login page.
- Public menu: "Sign in" renamed "Login".
- **Tests brought up to date** with earlier intentional changes (written assignments, file uploads and labs retired; renamed courses and buttons; card-based Question bank; generic error wording; Working-professional hero default): end-to-end suite 504 passed / 0 failed (password-only mode, as production); browser flows all passing — public 48, career/challenge/forms 25, staff 10, navigation 21, home 90, content studio 15, full LMS workflow 55; unit tests 561 passed.

## Release 42 (live 2026-10-18)

Image `release-20261018-42` (digest sha256:e8a1d916…da50). Live revisions: education `adivas-education-00147-sav`, engineering `adivas-engineering-00069-cew`. Rollback target: `00145-tak` / `00067-qor` (release 41). Backup "before release-20261018-42" taken first; no new migration.

- School home hero: the route planner is removed when the Ask ADIVAS box is shown; the ask box is now the hero panel beside the headline (`app/route-hero.tsx`, `.rh-in.solo` in `school.css`).
- Skill trial on course pages has its own stylesheet (`app/practice-lab.css`): pill switches, lettered A–D answer cards, one action bar, green/red result states, dark mode. Before this it was unstyled on the public site because its rules lived in `workspace.css`.
- Catalogue: the loose pathways link moved into the header as a "New to AI?" callout; the header is one tinted panel.
- Verified: 573 unit tests, ui-flow home/public/lms pass, both smoke jobs pass, live pages 200 and the three screens checked in a browser. Known: `validate-content` reports one existing file not in the catalogue (`complete-beginner-complete-beginner-office-programme`), not new in this release.

## Release 43 (live 2026-10-18)

Image `release-20261018-43` (digest sha256:eca62f8f…7601). Live revisions: education `adivas-education-00149-qoy`, engineering `adivas-engineering-00071-xom`. Rollback target: `00147-sav` / `00069-cew` (release 42). Backup taken first; no new migration.

- School home "at a glance" strip redesigned as four stat cards (programmes, AI programmes counted from the catalogue, subject areas, levels); the "Tamil for school students" fact is removed and the Tamil card now reads "Learn in English or Tamil".
- Verified: home and public browser flows pass, both smoke jobs pass, live pages 200 and the new strip text served live.

## Release 44 (live 2026-10-18)

Image `release-20261018-44` (digest sha256:5096765f…0d65). Live revisions: education `adivas-education-00151-red`, engineering `adivas-engineering-00073-pez`, both with env `TRUSTED_PROXY_HOPS=2`. Rollback target: `00149-qoy` / `00071-xom` (release 43). Backup taken first; no new migration.

- Per-IP rate limits: `networkKey` (lib/network.ts) reads the client address from the trusted load-balancer hop of X-Forwarded-For (IPv6 grouped by /64); leading client-supplied entries are ignored. Unset `TRUSTED_PROXY_HOPS` keeps the old single shared bucket.
- Conflicting-edit protection (lib/concurrency.ts): account, batch and lead lists carry a `version`; edits send it back as `base` and get 409 "changed by someone else" if the record changed in between. Callers without `base` keep working.
- Verified: 576 unit tests, e2e 508/0, staff/LMS/shell browser flows, a two-editor batch check locally; live pages 200, setting present on both services, login refusal path works. Not yet confirmed live: that the per-IP limit trips for one address (needs 30+ failed logins from one network, which would lock that network out of login for 15 minutes).

## Release 45 (live 2026-10-18)

Image `release-20261018-45` (digest sha256:cab29d9f…b1ce). Live revisions: education `adivas-education-00153-zoq`, engineering `adivas-engineering-00075-cip` (TRUSTED_PROXY_HOPS=2 kept). Rollback target: `00151-red` / `00073-pez` (release 44). Backup taken first; no new migration.

- Corporate site spacing: one section rhythm (`--sg-space`, 40–64px) across the page; the hero is sized to its content (no full-screen height, no "Scroll" cue).
- Corporate hero motion: "data rain" (app/signal-client.tsx HeroField). Falling streams, some carrying faint 0/1 and hex digits, are collected bottom-up into a shape that glows and then crumbles, looping AI → bar chart → rising line → shield with a tick. Phones get the rain only; reduced motion shows a still AI.
- Verified: public and home browser flows pass, smoke jobs pass, live pages 200; live hero captured building all four shapes, live section padding 64px.

## Release 46 (live 2026-10-18)

Image `release-20261018-46` (digest sha256:9ce651f4…45e1). Live revisions: education `adivas-education-00155-rig`, engineering `adivas-engineering-00077-noc`. Rollback target: `00153-zoq` / `00075-cip` (release 45). Backup taken first; no new migration.

- Counsellor "My day" (/admin/my-day) and Finance "Collections" (/admin/collections) and "Invoices" (/admin/invoices) pages, data from lib/desk.ts via GET /api/desk (blocked on the corporate host). Counsellors land on My day (menu: My day, Leads); Finance lands on Collections (menu: Collections, Invoices, Fees); the Super administrator also gets Collections and Invoices.
- Permissions: counsellors see only their own leads, administrators the whole team; finance figures need invoices.read_all. Seats are counts only.
- Verified: 579 unit tests (3 new in tests/desk.test.mjs), e2e 508/0, staff/LMS/shell/public/general browser flows; live pages 200, signed-out API 403, corporate host 404.

## Release 47 (live 2026-10-20): learner-first experience

Image `release-20261020-47` (digest sha256:56cbf70f…a879). Live revisions: education `adivas-education-00157-lup`, engineering `adivas-engineering-00079-muq`. Rollback target: `00155-rig` / `00077-noc` (release 46). Backup taken first; **migration 040 applied** (additive: lead request type `visit`, `callback_window`, `landing`; wider `site_events` name constraint). Old code works with it.

Goal pages, eight flagship routes, decision-led homepage, Certificates & recognition page, course-page decision facts, path finder (study time, URL state, context to enquiry), optional Skill Challenge sign-up, AI-only AI challenges and a question quarantine, centre-visit and callback-time enquiries, school contact enquiries become counsellor leads, honest placement wording, "Portfolio Project" wording, catalogue audience filter, 13 anonymous funnel events, sitemap and single-source phone. Full detail, tests and open decisions: `45-LEARNER-FIRST-HANDOVER.md`; review and proposals: `42`, `43`, `44`.

Verified: 585 unit, e2e 508/0, journeys 26/0, staff/LMS/studio/shell/public/general/home browser suites all passed; live pages, sitemap, fee and lead-access checks passed; live performance comparable to release 46 with less transfer.

## Release 48 (live 2026-10-21): owner decisions and security hardening

Image `release-20261021-48` (digest sha256:7caec2d0…ac59). Live revisions: education `adivas-education-00159-mej`, engineering `adivas-engineering-00081-mof`. Rollback target: `00157-lup` / `00079-muq` (release 47). Backup taken first; **migration 041 applied** (archive table; audit detail, sequence, hash chain and no-change triggers). Additive.

- TCPS wording "Authorised Training Centre of TCPS IT Education" in its four existing places; opening hours (Mon–Fri 9:30–20:00, Sat 9:30–18:00) on pages and in structured data; academic-head approval of course content and questions; career-support limits; hidden trainer/centre section; 28 school questions rewritten and released; 31 course audiences corrected; Ask ADIVAS in the hero (duplicate contact card removed); search box focus ring fixed.
- Security: batches and holidays archived before removal; tamper-resistant, detailed audit log with an integrity check on the Audit tab; Super admin and Finance always need an authenticator and a 12+ character password.
- Verified: unit 589/0, e2e 510/0 (password-only) and 525/0 (MFA on), all browser suites; live pages, wording, hours, limits, audiences and access checks passed. Live audit-chain check needs an administrator sign-in (Audit tab → Check audit log integrity).

## Release 49 (live 2026-10-21): assessment quality

Image `release-20261021-49` (digest sha256:81cbbb8e…c6b6). Live revisions: education `adivas-education-00161-bof`, engineering `adivas-engineering-00083-quc`. Rollback target: `00159-mej` / `00081-mof` (release 48). Backup taken first; **migration 042 applied** (question source `public_practice`; existing course-file copies marked).

- "Approved for delivery on DATE" (no approver claim on the page); related-subjects note only when a challenge borrowed questions; every practice question tagged with a course outcome (automatic tags marked for review); public practice questions refused in any quiz sent for review, approved or published; Question coverage page for the academic head.
- Verified: unit 591/0, e2e 512/0 and 527/0 (MFA on), all browser suites; live pages, wording, challenge borrow flag (AI & Data: 0) and API access checks passed.

## Unreleased (built after release 52, to ship together as release 53)
- **Security:** Next.js upgraded 16.3.4 → 16.3.8 (critical remote-code-execution advisory in `next/og`, high SSRF advisory in image optimisation). The audit now reports no known vulnerabilities.
- **Admissions flow** (migration 048): Start application on a lead, decision by a different administrator, enrolment into a batch with account creation, Finance told to invoice. Page `/admin/admissions`.
- **Student work** (migration 049): trainers set projects, labs and assignments; learners submit text, a link or one file (files only when `CLAMAV_HOST` and storage exist); mark or return with feedback. Pages `/learn/work`, `/trainer/work`.
- **Quiz results screens:** attempts list, item analysis and mark adjustment with a reason; studio "Flag for review" and overdue-review notice.
- **CI and monitoring** (migration 050): `scripts/ci.sh` release gate, GitHub Actions and Cloud Build configs, `/api/health` (live, deep, jobs), job heartbeat, structured JSON logs with failure references, runbook updated.
- **Reminders and calendar:** class (24 h, 90 min), quiz-closing and work-due reminders from the hourly job; private `.ics` calendar feed for learners and trainers.
- Retired course file `complete-beginner-complete-beginner-office-programme.json` moved to `content/archive/retired-courses/` (the course left the catalogue in the office consolidation; the content check now passes).
- Docs: `22-CI-AND-OBSERVABILITY.md`.

## Unreleased: online classes (migration 051, after release 55)
- Trainers paste a meeting link once per online batch (and may override it per class); learners get a **Join class** button on the dashboard and the attendance page from 15 minutes before the class until 30 minutes after it ends. The link is never part of any list or page: it is returned only by the Join action, which logs the click.
- After a class the trainer adds a **recording link** and **class notes**; the batch's learners see them next to that class.
- The attendance sheet shows who clicked Join, with a button to mark those learners present. It is a hint only: nobody is marked absent automatically.
- The private calendar feed carries the meeting link for online classes. Staff can open the link early to start a class (not logged as a join).
- Add to the school smoke script at the next release: migration `051_online_classes.sql` present and tables `session_joins` readable.

## Fix: audited actions failed in production (migration 052)
- **Symptom:** after entering the MFA code, sign-in failed (HTTP 503). The same failure hit any action that writes an audit entry: fee decisions, studio changes, attendance, invites, calendar links.
- **Cause:** the web app runs as the limited database role `adivas_app` (table privileges only). Migration 041 (release 48) gave the `audit` table a counter (`seq bigserial`) that was never granted to `adivas_app`, so every audit insert failed with `permission denied for sequence audit_seq_seq`. Tests ran as one superuser and could not see it. The first failure in the logs is 2026-10-20 20:07 UTC, just after release 48.
- **Fix:** migration `052_grant_sequences_to_app.sql` grants usage on all counters (and future ones) to `adivas_app`; the deployment guide lists the grant; `/api/health?deep=1` now fails when the app role lacks audit privileges; a regression test (`tests/app-role-privileges.test.mjs`) reproduces the failure with a limited role and proves the fix.

## Unreleased: SMS and WhatsApp reminders, switched off (migration 053)
- Providers: MSG91 (SMS) and WhatsApp Business Cloud API, plus a `log` provider for dry runs. Off unless `MESSAGING_ENABLED=1` and a provider is set; while off, learners see nothing and no message can be queued or sent.
- Opt-in on the learner Profile page (shown only when on), number confirmed by the learner, new opt-in after a number change, daily cap of 6, quiet hours 9 pm to 7 am IST, reminders expire when the class, quiz or deadline has passed, 3 attempts per message. See `docs/adivas/22-CI-AND-OBSERVABILITY.md` section 6.

## Unreleased: SEO and traffic analytics (migration 054)
- Sitemap: removed the 68 sign-in-only `noindex` learner-syllabus pages; `<lastmod>` only where a real content change date exists (it was the request time on every page).
- Course pages: unique search titles ("Tally Prime + GST course in Madurai (8 weeks) | ADIVAS") and descriptions with real weeks and training hours, for all 68 courses; weak titles fixed on 7 other pages; `/school/ai-pathways` gets a canonical, title and description; catalogue page retitled.
- Structured data: CollectionPage/ItemList on the course list; ContactPage with the school's address and phone on the contact page.
- `school.techadivas.com/` now redirects permanently (308) to `/school`.
- Analytics: sessions counted once with a fixed traffic source (Google, Bing, other search, social, WhatsApp, other site, paid, campaign, direct) and landing-page group; shown on the admin overview. Cookie-free, honours Do Not Track.
- `scripts/seo-audit.mjs` crawler; tests `seo-course`, `landing`. Plan and owner checklist: `docs/adivas/23-SEO-AND-SEARCH-PLAN.md`.

## Unreleased: curriculum market validation
- Public course pages show "You finish with: …" for each module (the last week's deliverable, first sentence only; the weekly plan stays private). Test covers all 385 modules.
- Tools: `scripts/curriculum-terms.mjs`, `scripts/market-terms.mjs`, `scripts/job-skills-count.mjs`, `scripts/curriculum-outputs-audit.mjs`. Report: `docs/adivas/24-CURRICULUM-MARKET-VALIDATION.md`. No course content was changed.

## Unreleased: public fees and the Digital Marketing with AI course
- Course fees (the approved amount in `course_fees`) are shown to everyone on the course page, in the catalogue and in the course's search data, always as "Course fee only. GST as applicable and the examination fee are charged separately" (confirmed by the institute, 2026-10-22: no material fee). Courses without an approved fee (14 proposed AI programmes and the new course) say "Fee to be announced" and publish no offer. In search descriptions a price appears only together with "GST and exam fee extra"; where the sentence would not fit, the price is left out. Fee proposals, reasons and approval history stay private.
- New draft course `digital-marketing` (Digital Marketing with AI, 12 weeks, college and professional, migration 055); registered with the proposed programmes until its fee is approved. Needs a subject expert's check before approval (see the author's report items: source links, tool and policy statements, Tamil diagram labels).

- Approximate fees for the 15 unpriced programmes (migration 056, seed): AI for Teachers 4,900; AI Productivity and AI Explorers for Kids 6,900; AI Content and Design, AI and Creative Coding for Teens, AI for Finance, AI for Sales and Marketing, AI for HR 7,900; AI for Managers 8,900; AI Workflow Automation 11,900; AI-Assisted Business Data Analysis 12,900; RAG Quality and Evaluation and AI Application Security and Reliability 14,900; Digital Marketing with AI 15,900; AI Agents and Automation Builder 17,900. A first, lower set was revised upward the same day (priced by who pays, not by the lowest beginner rate).

- Owner changes, 2026-10-22: the 15 approximate fees were raised by Rs 3,000 each (range 7,900 to 20,900; migration 056 and the seed updated before release); Diploma and Post-Graduate courses are switched off on the public site (list in PUBLIC_HIDDEN, lib/taxonomy.ts; advanced computer programming, Python and database and advanced Java diplomas stay; enrolled learners, batches and fees are untouched); public pages show durations in months only (no hours) (the 'about 1 hour a day' line was added and then removed the same day because 22 courses run about 2 hours a day); the catalogue groups courses as AI Courses and Skill Development Courses.

- Version policy (2026-10-22): teach the latest long-term-support Java (JDK 25), Python 3.14 (3.15 is two weeks old; revisit at the next review), Spring Boot 4.x, JUnit 6. MySQL 8.4 and AutoCAD 2025 source lists still to re-check.

- Release 64: the "Ask ADIVAS" matching-programmes card follows the light or night theme (it was unreadable dark-on-dark because the bright brand theme forced dark text inside the hero copy).

- 2026-10-23: AI and Machine Learning rewritten as the engineering path (deep learning, vision, language, forecasting, deployment; 20 weeks, 40 new questions); Python Full Stack lessons: the 24 filler lessons removed, 9 real lessons added (11 real in total); Ask ADIVAS (questions from site facts, job-advert check), audience tabs on the catalogue, optional "WhatsApp me this roadmap" on the career quiz and path finder, syllabus overview PDF (/api/syllabus), honest "written by Tech Adivas engineers, expert review in progress" badge in place of the draft notices, flagship search titles and headings, the practice-question "How sure are you?" step removed, printing no longer produces blank pages (the resume-only print rule is scoped to the resume page), one shared search-field look (class sf, app/styles/components/search.css) on every search box, school-learner lines removed from prerequisites of courses with no school audience.

## Update — admin course registry (23 October 2026)

New operational screen `/admin/courses` (API `/api/courses`, logic `lib/courses.ts`) for the Academic head and Super administrator. It manages the database `courses` table that batches, fees, leads, enrolments and learners point at; public pages, search and sitemap still read `lib/catalogue.ts`. Create, edit (compare-and-set), deactivate, reactivate and guarded permanent delete, all audited. Fees stay in the Fees screen. Guide: `32-ADMIN-COURSE-REGISTRY.md`. Tests: `tests/course-registry.test.mjs`, the "Course registry" block of `tests/e2e/run.mjs`.
