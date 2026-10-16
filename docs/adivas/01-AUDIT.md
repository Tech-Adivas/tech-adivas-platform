# ADIVAS LMS — Phase 1 Audit (Discover)

Audit date: 12 October 2026. Evidence: repository at commit `6c8a244` (72 tracked files), local `tsc --noEmit` (pass) and `next build --webpack` (pass, 13 routes). Nothing here was verified against a live GCP deployment or the production database; none exists yet per `gcp/DEPLOYMENT.md`.

## 1. What the repository actually is

| Item | Finding (evidence) |
|---|---|
| Stack | Next.js 16.3.4 (App Router, `output: 'standalone'`), React 19, TypeScript strict, `pg`, `lucide-react`. No ORM, no test runner, no linter. |
| Deployment | `Dockerfile` (Node 24, pnpm 11.25), Cloud Run + Cloud SQL (PostgreSQL) described in `gcp/DEPLOYMENT.md`. `proxy.ts` splits surfaces by `APP_SURFACE` (`engineering` / `education`). |
| Data access | `lib/platform.ts`: a D1-style adapter (`prepare().bind().first/all/run`, `batch`) over `pg`, rewriting `?` to `$n`. Parameterised SQL everywhere. |
| Schema | `gcp/migrations/001_initial.sql`: 15 tables. Migration runner is hash-locked and ordered (`gcp/scripts/db-job.mjs`), so new schema must be a **new numbered file**, never an edit to 001. |
| Course data | `lib/catalogue.ts`: 55 records from `TCPS_Programme_Fees.xlsx` v6 (7 Oct 2026). Seeded into `courses` by the admin `seed-catalogue` action. |
| Content | `lib/curriculum.ts` (Computer Basics, 8 lesson drafts), `lib/assessments.ts` (legacy 4-week bank), `lib/lms-bank.ts` (weekly/career generators), `modules` table for trainer-authored lessons. |
| Code style | Extremely dense one-line functions; 30 KB admin panel in one file. Hard to review and test. |

### Separation of the two businesses (required by the brief)

- Corporate: `/`, `/services`, `/contact`, `/engineering`. Education: `/school/*`, `/learn`, `/admin`. Shared: one root `layout.tsx` (metadata title is "Tech Adivas" and applies to school pages unless overridden by `app/school/layout.tsx`, which it is), one `premium.css` of 758 lines for both brands.
- `proxy.ts` enforces the split only when `APP_SURFACE` is set. In a single-service deployment both sites share cookies, CSP and `/api/portal`.
- Footer of the corporate site links "Visit ADIVAS education"; the education footer links "Staff workspace" (`/admin`) publicly. Fine functionally, but the staff entry point is advertised to students.
- **Risk:** the corporate root layout still sets `lang="en"` and the Tamil assessment text relies on per-element `lang="ta"`; no school-specific `<html>` branding. `metadataBase` falls back to a `chatgpt.site` hostname (`app/layout.tsx`) — must be replaced with the real domain before launch.

## 2. Module-by-module audit

Severity: C critical, H high, M medium, L low. Effort: S ≤2 days, M ≤2 weeks, L >2 weeks.

| Area | Exists | Works (evidence) | Missing / outdated | Severity | Student impact | Effort | Action |
|---|---|---|---|---|---|---|---|
| Homepage (`/school`) | Hero, journey map, 3 audience cards, CTA | Builds, renders | Fixed 3-audience model; no pathways, outcomes, projects, student-experience sections | M | Medium | M | Restructure per §IA; do not add promo banners |
| About | None as a page | — | No About, no academic-association page, no faculty | M | Medium | S | Add About page with verified facts only |
| Course catalogue | Flat list, 3 buckets ("Diploma Courses" 25, "Other Courses" 16, "Programming" 11, "Accounting" 3) | Search + category select work | **Mixed taxonomy**: diplomas, certificates and soft-skill workshops in a catch-all "Other Courses"; no level, no program-type filter, no detail page, card shows fee + duration only | **H** | High | M | **Implemented in this change** (see §3) |
| Course details | None (cards link to a contact form) | — | No overview, prerequisites, modules, outcomes, assessment, certification text | **H** | High | M | **Implemented (v1)**: only fields that exist in verified records; unknown fields are shown as "pending academic approval", not invented |
| Registration | None public; admin creates accounts | Admin-create with temp password works by code review | No self-registration, no application, no consent capture for minors at sign-up, no email delivery (temp password shown to admin) | H | High | L | Admissions module (Phase 1 backlog, schema added) |
| Login / sessions | PBKDF2-SHA256 600k, HttpOnly+Secure+SameSite=Strict cookie, hashed session tokens, rate limiting, Origin check | Strong by review | No password reset flow for users (admin reset only), no MFA for staff (noted in VERIFICATION.md), `Secure` cookie means plain `http://localhost` login can't be tested without TLS | M | Medium | M | Self-service reset needs email provider; MFA later |
| Student dashboard (`/learn`) | Overview, courses, assessments, receipts, profile | Works by review | No next class, attendance, progress %, assignments, trainer feedback. Learners are deliberately denied scores — **conflicts with the brief** ("meaningful feedback", "weekly performance") | H | High | M | Product decision needed: release scores after trainer review. Not changed here |
| Trainer / Admin dashboard (`/admin`) | One 29 KB panel: accounts, assignments, assessments, reports, lesson editor | Works by review | No batches, attendance, grading rubrics, assignments; role UX mixed in one file | H | High | L | Split by role; add batch/attendance |
| Career assessment | 18 RIASEC-style items + 5 digital scenarios + 2 reflections; 3 audiences (school/college/professional); Tamil+English | Seeded, staff-only reports | Brief asks 7 audiences (Class 6–8, 9–10, 11–12, college, graduate, professional, changer), more question types, explainable recommendations with confidence. Current design hides all results from the student, by design | H | High | L | Phase 2 framework (`docs/adivas/03-…` backlog) |
| Weekly assessment | 1,174 generated draft checkpoints across 55 courses | Generated, drafts only | **Content is templated, not authored.** VERIFICATION.md itself says they need trainer review. Not tied to learning outcomes; no question-level metadata; no rubrics, no randomisation | H | High | L | Do not publish as-is |
| Study materials | `modules` table; 8 lessons for Computer Basics | Works | 54 of 55 courses have no lesson content. No video/PDF/diagram support | H | High | L | Content studio (Phase 1/2) |
| Assignments / labs / projects | None | — | Entirely missing | H | High | L | New module |
| Progress | Lesson "mark complete" only | Works | No weekly progress, completion %, competency tracking | M | Medium | M | Derive from existing `progress` + new tables |
| Attendance / batches | None | — | Missing; brief requires batch, room, trainer, lab clash prevention | H | High | L | Schema added (002), logic later |
| Certificates | None | — | No issuance, no verification | M | Medium | M | Schema added (002) |
| Notifications | None | — | No email/SMS provider configured | M | Medium | M | Needs provider decision (cost) |
| Reports | Staff can read single submissions | Works | No aggregate analytics | M | Medium | M | After batches/attendance exist |
| Contact / enquiry | `/api/portal` `enquiry` action → `enquiries` table | Honeypot, rate limit, validation | Free-text `interest` string prefixed "ADIVAS:"; no lead status, owner, follow-up. Leads and students are separate (good) | M | Medium | S | Lead pipeline schema added (002) |
| Mobile / a11y | Skip link, `aria-*`, focus rings, text-size toggle, `lang="ta"` | Partial by review | **Never browser-tested** (VERIFICATION.md: "Real browser … QA pending"). `globals.css` sets Arial as the body font while `premium.css` declares Manrope; Tamil uses a bundled Noto Sans Tamil. h1 up to 6.1rem — violates "avoid oversized headers" | M | Medium | M | Browser QA this change for catalogue pages only |
| SEO | Page titles/descriptions, OG | Basic | No sitemap, robots, JSON-LD `Course` data | L | Low | S | Add with course detail pages |
| Security | See login; CSP, HSTS, X-Frame-Options, nosniff; audit table; scoped report access | Strong by review | CSP allows `'unsafe-inline'` scripts; no file-upload handling (none exists); no CSRF token beyond Origin+SameSite (acceptable) | M | — | S | Tighten CSP when nonces are introduced |
| Tests | **None in repo.** VERIFICATION.md cites `scripts/check-site.mjs` and `scripts/check-postgres.mjs` from the original sandbox; they are **not in this repository** | — | The "190 passed" claim cannot be reproduced from this repo | **H** | — | M | Add a test runner; this change adds taxonomy integrity tests |

## 3. Catalogue and course-structure problems (evidence from `lib/catalogue.ts`)

1. **Categories mix concepts.** `category` is one string with four values. "Diploma Courses" (25) holds Diploma in Computer Applications beside "Advanced Diploma in Software Engineering" and a Post Graduate Diploma in Computer Teacher Training. "Other Courses" (16) holds Computer Basics, Cyber Security, Cloud & DevOps, Resume Building (₹990, 1 week, 6 hrs) and AI Mock Interview (₹990, 2 hrs). Program type, subject and difficulty are not separable.
2. **Duplicate-looking programmes.** `das` ("Diploma in Accounting Software", ₹16,900, 192 hrs) and `doas` ("Diploma in Accounting Software", ₹19,900, 240 hrs) share a title; `doa-coa` and `dmo` and `dca` overlap heavily (Word/Excel/PowerPoint). `dchnw`/`dcht-ccht` overlap on hardware. **Not resolved here — flagged for the institute.**
3. **Opaque slugs/titles** from spreadsheet import: `python-foundation-programming-foundation-with-python`, `office-office-skills-word-excel-powerpoint`, `complete-beginner-complete-beginner-office-programme`, title "Basics - Computer Basics & Digital Confidence". Slugs are stored in `courses.id` and referenced by enrolments, so **they were not changed**.
4. **Duration inconsistency.** Training hours per week range from 2 (`ai-mock-interview`) and 6 (24-week diplomas such as `dca`, 144h) to 13.2 (`mern-full-stack`, 264h/20w); 48-week diplomas such as `dit` run 6h/week. Weeks are "proposed" (VERIFICATION.md), not approved.
5. **Brief's requested course groups not present in the verified records:** AI Fundamentals, AI for School Students, Applied ML, AI Agents/Workflow Automation, Software Testing/QA, API Development, Networking Fundamentals, AWS & Cloud Infrastructure as separate items, Infrastructure Automation, Junior/Corporate programs. These are **not added to the catalogue** because the brief forbids inventing fees/institutional data. They are listed as candidate programmes for the institute to approve.
6. **No VAT-focused or payroll/MIS modules** were found in `topics` (grep: none). Nothing to remove.
7. **Cloud & DevOps** exists once (`cloud-devops`, ₹34,900, 24 weeks, 288 hrs) — fee preserved.
8. **Copy risk:** several summaries say "checked AI tools"; descriptions make no placement, IIT or accreditation claims (grep for guarantee/placement/IIT/NPTEL: none).

## 4. Missing LMS functionality (ranked)

1. Batches, timetable, room/lab/trainer clash prevention, attendance (none exist).
2. Admissions lifecycle (enquiry → counselling → application → fee confirmation → enrolment → batch). Today an admin creates an account by hand.
3. Assignments, practical labs, project submissions, rubrics, trainer feedback.
4. Course content authoring beyond a text field per week (no versioning, no review states for lessons beyond `draft/published`).
5. Learner-visible progress and released feedback.
6. Fee records, receipts, instalments (no data model).
7. Certificates with public verification.
8. Parent/guardian access with verified relationships.
9. Notifications (needs email/SMS provider).
10. AI Tutor (needs retrieval corpus of approved content that does not exist yet — 54 of 55 courses have none).

## 5. Curriculum & assessment gaps

- Only Computer Basics has authored lessons (8). 1,174 weekly checkpoints are generated drafts with no learning-outcome mapping, rubrics, or review states.
- Assessment states are `draft/published/archived`; the brief requires `Draft → Under Review → Approved → Published → Scheduled for Review → Archived` and immutable versions (the code snapshots into `submissions.snapshot`, which is the right basis).
- Career survey is original and appropriately caveated; Tamil text quality needs native-speaker review (not verifiable by me).
- No question-bank table: questions live inside `assessments.definition` JSON, so per-question analytics, reuse and QTI export are not possible without a model change.

## 6. Research plan and source list

Research is **planned, not yet performed.** No source below has been read for this change, and no curriculum has been drafted from them. Planned primary sources (review date to be recorded per source when read):

- NPTEL / SWAYAM course syllabi (Python, DBMS, Cloud Computing, Data Analytics); IIT Madras, Bombay, Kanpur, Delhi, Hyderabad public course pages (reference only; no copying, no affiliation claims).
- NSDC / Sector Skill Council qualification packs (IT-ITeS SSC NASSCOM) for job roles and NSQF levels.
- AICTE/UGC guidance on diploma/certificate nomenclature (needed to validate "Diploma", "Post Graduate Diploma" titles and permissible certification claims).
- AWS Skill Builder, Microsoft Learn, Google Cloud Skills Boost, Cisco Networking Academy — learning-path structure only.
- Digital Personal Data Protection Act 2023 and Rules (children's data, verifiable guardian consent) — to be reviewed by a qualified professional.
- Standards: 1EdTech LTI 1.3, QTI 3.0, xAPI, WCAG 2.2.
- Tamil Nadu State Board (Classes 6–12) computer science/ICT syllabus for school career-assessment items.

## 7. Proposed information architecture (education site)

```
/school                      Home
/school/courses              Catalogue (filter: program type · subject · level · duration · goal)
/school/courses/[id]         Course detail (Overview · What you learn · Assessment · Certification · Enquire)
/school/career               Career discovery (links to assessment in /learn)
/school/about                About ADIVAS & association (Phase 1 backlog)
/school/contact              Enquiry / admissions
/school/privacy              Learner privacy
/learn                       Learner workspace (role: learner)
/admin                       Staff workspace (admin, trainer, counsellor → split per role, backlog)
```

Corporate site (`/`, `/services`, `/contact`) remains separate and untouched.

## 8. Technical impact and risks

- Keep Next.js + PostgreSQL + `pg` adapter; no new framework is justified. Add Vitest-free tests using Node's built-in test runner (`node --test`) to avoid new dependencies.
- New schema ships as `gcp/migrations/002_*.sql` (additive only, no changes to 001, no data migration).
- **Risk:** Node engine `>=24` in `package.json`; this machine has Node 22.18. Build and type-check passed under 22; CI must use 24.
- **Risk:** production behaviour of `Secure` cookies on non-TLS staging.
- **Risk:** nothing is deployed; I cannot validate Cloud Run, Cloud SQL, IAM or rollback.
- **Risk:** AI Tutor, payment gateway, SMS/email, video hosting and virtual labs each carry recurring cost and vendor decisions — not started.

## 9. Prioritised roadmap

| # | Item | Phase | Status |
|---|---|---|---|
| 1 | Audit + gap analysis (this document) | 1 | Done |
| 2 | Independent taxonomy (program type, subject, level) over the 55 verified records, with integrity tests | 1 | Done in this change |
| 3 | Catalogue filters + course detail pages, honest about pending content | 1 | Done in this change |
| 4 | Migration 002: leads, admissions, batches, attendance, assignments, certificates tables | 1 | Schema only; no UI/API yet |
| 5 | Admissions UI/API (lead status, counsellor follow-up) | 1 | Not started |
| 6 | Batch/timetable/attendance with overlap constraints | 1 | Constraints in schema; app logic not started |
| 7 | Learner dashboard: progress, next class, feedback release policy | 1–2 | Needs product decision |
| 8 | Content studio with review states and versions | 1–2 | Not started |
| 9 | Career assessment v2 (7 audiences), question-bank table | 2 | Not started |
| 10 | Assignments/labs, parent portal, certificates + verification, fees | 2 | Not started |
| 11 | AI Tutor, Skill Passport, placement hub, standards | 3 | Not started |

## 10. Decisions needed from the institute (not guessable)

1. Are `das` and `doas` genuinely different programmes? Which titles are legally permissible ("Diploma", "Post Graduate Diploma")?
2. Approved weekly syllabus per course (current weeks are proposed from a 4-weeks/month assumption).
3. Should learners see scores/feedback after trainer review? (Current design hides them.)
4. Candidate new programmes (AI Fundamentals, AI for School Students, Networking, QA, etc.) with fees.
5. Email/SMS and payment providers; hosting budget for AI/video.
