# V4 master prompt: audit findings, RBAC matrix and honest status (12 October 2026)

## Highest-risk findings (evidence from this repository)

| # | Finding | Evidence | Status |
|---|---|---|---|
| 1 | **Fees were public.** All 55 fees shipped in the browser bundle and were rendered on catalogue and course pages. V4 requires public visitors to see no fee. | `lib/catalogue.ts` imported by client components; `app/catalogue.tsx`, course page | **Fixed.** Fees live only in `lib/course-fees.seed.ts` (server-only seed) and the `course_fees` table. Build-output scan test passes. |
| 2 | **Trainers and learners received the fee column** through `SELECT c.* FROM courses` (`app/api/lms/route.ts`). | Lines for trainer and learner course lists | **Fixed.** Explicit column lists; migration 003 moves fees out of `courses` and zeroes the legacy column. A test fails the build if `SELECT * FROM courses` or `c.*` reappears in API routes. |
| 3 | No fine-grained RBAC: four roles, `role==='admin'` checks scattered through routes. | `lib/security.ts`, route files | **Partly fixed.** New deny-by-default permission layer (`lib/rbac.ts`) governs all new endpoints (fees, invoices, leads). The legacy `/api/lms` and `/api/portal` routes still use their original role checks and are **not** migrated to it yet. |
| 4 | Enquiries had no lifecycle, owner, consent record or duplicate control. | `enquiries` table, `/api/portal` enquiry action | **Fixed for the new lead flow** (`/api/leads`, `leads` table). The older contact form still writes to `enquiries`; unify next. |
| 5 | No fee approval control. | n/a | **Fixed.** Maker-checker: proposer cannot approve (service and database constraint), audit logged. |
| 6 | Silent error swallowing in `/api/lms` and `/api/portal` made failures undiagnosable. | `catch{return json(503)}` | **Fixed** (message logged server-side, never returned). |
| 7 | Files in the iCloud-synced folder were evicted (build silently failed). Root cause: the Mac's disk was 100% full (2.7 GB free), so macOS offloaded files. | `ls -lO` showed `dataless`; `df` | **Fixed.** Project moved to local disk (`~/dev/adivas-lms`); Docker images/build cache and app caches cleared (free space 2.7 GB to 36 GB). The original folder under Documents was left untouched. |
| 8 | **Production blocker: every POST would be rejected on Cloud Run.** The same-origin check compared the browser `Origin` with `new URL(request.url).origin`, but the standalone server reports its bind address (`http://0.0.0.0:8080`), so real browsers never matched. Sign-in, enquiries and all forms would return 403. Pre-existing in the original code. | Reproduced in the production container; curl with `Origin: http://0.0.0.0:8080` passed, any real origin failed | **Fixed** (`lib/origin.ts`: expected origin from Host / X-Forwarded-Proto; optional `ALLOWED_ORIGINS`); 4 unit tests; 84 end-to-end checks pass against the production container. |
| 9 | **Production blocker: the Docker build failed.** The Dockerfile copied only `package.json` and the lockfile, not `pnpm-workspace.yaml`, so `pnpm install --frozen-lockfile` failed with an overrides mismatch. Pre-existing (same in the first commit); also in `gcp/Dockerfile`. | `docker build` exit 1 | **Fixed** in both Dockerfiles; image builds and runs. |

## Permission matrix (implemented in `lib/rbac.ts`, tested in `tests/authz.test.mjs` and `tests/e2e/run.mjs`)

| Permission | super_admin | institute_admin / admin | finance_admin | counsellor | academic_head, trainer, learner, parent, public |
|---|---|---|---|---|---|
| fees.read (schedule) | yes | yes | yes | no | no |
| fees.propose | yes | yes | yes | no | no |
| fees.approve (never own proposal) | yes | yes | no | no | no |
| fees.quote (one course) | yes | yes | yes | only by explicit, revocable grant | no |
| permissions.grant | yes | yes | no | no | no |
| invoices.write / read all | yes | no | yes | no | no |
| own invoices | n/a | n/a | n/a | n/a | learner reads own only (not-found for others) |
| leads: read all / assign | yes | yes | no | no | no |
| leads: read/update own assigned | yes | yes | n/a | yes | no |
| mark lead "enrolled" | yes | yes | no | no | no |

Roles `finance_admin`, `academic_head`, `super_admin`, `institute_admin`, `parent` exist in the database constraint and can be created by an administrator. `admin` is the legacy institute-administrator role. Parent and academic-head features are **not built**: those roles currently have no permissions.

## Verified this session
- 2 new unit suites: 15 authorization tests on real PostgreSQL (PGlite), mutation-checked (deliberately weakened rules were caught); 1 build-output leak scan.
- `tests/e2e/run.mjs`: 51 HTTP checks against the running Next.js app with the real `pg` driver and all three migrations applied by the project's own migration runner. Covers anonymous/learner/trainer/academic/counsellor fee refusal, maker-checker, quote grants, invoice IDOR, public lead capture with duplicate merge, lead scoping, session revocation.
- Browser: public lead form submitted end to end; admin leads and fees pages render real data; signed-out staff pages refuse.

## Not done (V4 items still open; do not assume they exist)
- **Research (Parts 6 and 9): not performed.** No top-institution matrix, no competitor or Madurai pricing study, no proposed fee ranges. Nothing was invented. Existing fees are unchanged (Cloud & DevOps stays 34,900).
- Authentication: **done** for TOTP MFA (required for privileged roles; encrypted secrets, replay protection, recovery codes, break-glass reset), self-service password reset (single-use hashed tokens, 30-minute expiry, identical responses), idle timeout for staff, and the new admin roles in the older routes. **Still open:** email verification (only matters once public self-registration exists; there is none), real email delivery (provider untested), WebAuthn/passkeys, CSRF tokens beyond Origin + SameSite=Strict (acceptable for same-site JSON APIs).
- Dynamic assessment engine: **now implemented for 4 question types** (see 06-ASSESSMENT-ENGINE.md). Still open: other question types, uploads, and rewiring the older JSON-based weekly papers to the new bank.
- Portals: **student and trainer portals, batches, attendance, assignments and certificates are now built** (see 02-CHANGES.md). Still open: content studio for authoring lessons (course content is JSON files), notifications (email/SMS), recurring timetables. The parent progress view is built (see 02-CHANGES.md); its consent model needs legal review.
- AI tutor, mock interviews, Skill Passport, project marketplace. (Skill Challenge, Career Roadmap and the parent view are built.)
- File storage and uploads: **assignment attachments are built** (private storage, content-checked, per-file access control; see 08-FILE-STORAGE.md). Not verified against a real GCS bucket or ClamAV. Still open: video and large files, content-studio file library, profile photos, retention jobs.
- SEO: sitemap/robots/metadata exist; no Search Console, analytics or consent banner; no local-SEO landing pages; no FAQ content.
- WhatsApp click-to-chat, demo scheduling calendar, follow-up reminders/notifications (needs an email/SMS provider decision).
- Lighthouse/axe accessibility audit, load/penetration testing, GCP deployment (the Docker image builds and runs locally; see 07-DEPLOYMENT-AND-OPERATIONS.md).
