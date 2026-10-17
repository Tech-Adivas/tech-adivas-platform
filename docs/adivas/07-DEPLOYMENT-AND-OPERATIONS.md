# Deployment and operations notes (verified locally 12 October 2026)

**What was verified:** the production Docker image builds (`docker build .`), runs as the same non-root user Cloud Run will use, serves the static pages with the production CSP, and passes the HTTP end-to-end suite against a PostgreSQL-compatible database with all migrations applied by the project's own runner (226 checks; 232 against the dev server, which also reads the dev mail log). **Not verified:** Cloud Run, Cloud SQL, Secret Manager, IAM, custom domains, TLS, Cloud Armor, a real PostgreSQL server (the test database is PGlite), real email delivery.

## Defects found by running the real container (both pre-existing, both fixed)
1. `Dockerfile` and `gcp/Dockerfile` omitted `pnpm-workspace.yaml`, so `pnpm install --frozen-lockfile` failed (overrides mismatch). The image could not be built.
2. The same-origin check compared `Origin` with `new URL(request.url).origin`. In the standalone server this is `http://0.0.0.0:8080`, so every real browser POST (sign-in, enquiries, forms) would have been rejected. Now `lib/origin.ts` derives the public origin from `Host` and `X-Forwarded-Proto`.

## Required configuration (Secret Manager / Cloud Run env)
| Name | Purpose | Notes |
|---|---|---|
| `PGHOST`, `PGUSER`, `PGDATABASE`, `PGPASSWORD`, `PG_POOL_SIZE` | Database | Existing. Use separate DB users for the web service and the migration job. |
| `MFA_ENCRYPTION_KEY` | 32-byte key, 64 hex characters, encrypts authenticator secrets | **Required.** Without it MFA setup fails closed and privileged accounts cannot sign in. Generate once, store in Secret Manager, never change without re-enrolling users. |
| `PUBLIC_BASE_URL` | Origin used in emailed reset links, for example `https://learn.example.com` | **Required in production** (a forged Host header must not decide where reset links point). |
| `MAIL_PROVIDER=smtp`, `SMTP_HOST`, `SMTP_PORT` (465 = TLS), `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM` | Outbound email through an authenticated mailbox (for example Zoho Mail for contact@techadivas.com) | Verified against a local SMTP server in tests (delivery, wrong password, outage and retry). **Not yet run against the real mailbox**: needs the mailbox app password in Secret Manager, and SPF, DKIM and DMARC for techadivas.com confirmed first. |
| `MAIL_PROVIDER=resend`, `RESEND_API_KEY`, `MAIL_FROM` | Outbound email | Without a provider, reset emails are not sent (the user still sees the generic message). The Resend call is **untested against the live service**. |
| `STORAGE_PROVIDER=gcs`, `GCS_BUCKET` | File uploads (optional; see `08-FILE-STORAGE.md`) | Without them uploads are off and text submissions still work. |
| `ALLOWED_ORIGINS` | Optional extra exact origins (staging) | Comma separated. |
| `APP_SURFACE` | `education` or `engineering` | Existing. The engineering surface returns 404 for `/api/lms`, `/api/fees`, `/api/leads`, `/api/quiz`. |

## Order of operations for a release
1. Back up Cloud SQL. 2. Run the migration job (`npm run migrate`): applies `002` to `015` in order; each is additive and hash-locked, so never edit an applied file, fix forward with a new number. `002` needs the `btree_gist` extension (trusted on PostgreSQL 13+; confirm on staging). 3. Seed the catalogue once as administrator, then `npm run import-questions` to load the draft question bank. 4. Deploy the image. 5. Smoke test: `/school`, a course page, sign in as a privileged account (MFA enrolment appears at first sign-in).

## Rollback
Redeploy the previous Cloud Run revision (code). Database: migrations are additive. 003 moves fee values into `course_fees` and zeroes `courses.fee`; to roll back code only, the previous revision would read zeros, so restore from the pre-release backup rather than reverse 003 by hand.

## Operations
- **Lost authenticator (staff):** another administrator uses the API action `admin-reset-mfa`, or an operator runs `TARGET_EMAIL=user@example.com npm run reset-mfa` with database access. Both are audited and force re-enrolment.
- **First administrator:** `ADMIN_EMAIL`/`ADMIN_PASSWORD` with `npm run bootstrap`; at first sign-in the account enrols MFA, then replaces its temporary password.
- **Housekeeping:** `npm run cleanup` removes expired sessions, old rate-limit rows and expired reset tokens; schedule it (Cloud Scheduler, daily).
- **Staff sessions** expire after 60 minutes idle (8 hours absolute); learner sessions last 7 days; sessions waiting for a second factor last 15 minutes.
- **Test harness:** `npm run e2e` starts a fresh throw-away database and the app and runs the end-to-end suite. `npm test` runs unit/integration tests (PostgreSQL via PGlite) and, after `next build`, a scan of the built output for fee data.


## Notifications

In-app notifications always work. Email is optional: set `MAIL_PROVIDER` (`resend` needs `RESEND_API_KEY` and `MAIL_FROM`) and `PUBLIC_BASE_URL`. Emails carry only a title and a sign-in link, never scores, feedback, names or fee amounts. To retry failed emails and raise content-review reminders, set `NOTIFY_CRON_SECRET` (24+ random characters) and have Cloud Scheduler POST `/api/notifications/deliver` with the header `x-cron-secret` (hourly is enough). Without the secret that endpoint returns 404. SMS and WhatsApp are not built (they need a provider and DLT/template registration decisions).


## AI tutor

Off by default. To switch on: `TUTOR_PROVIDER=anthropic`, `ANTHROPIC_API_KEY` (Secret Manager), optional `TUTOR_MODEL` (default `claude-haiku-5-5`) and `TUTOR_AUDIENCES` (default `school,college,professional` since release 40, by the owner's decision; the tutor answers only from the learner's course material at school level and refuses anything else. Set `college,professional` to switch school learners off again). Each learner gets 30 questions per rolling day and 10 per minute; cost scales with those limits, so set a spend cap in the provider console. Conversations are private to the learner and purged after 90 days by the scheduled `/api/notifications/deliver` job (see Notifications). Nothing identifying the learner is sent to the provider. The live provider call has not been exercised in this project's tests.


## Mock interview

Uses the same provider settings as the AI tutor (`TUTOR_PROVIDER`, `ANTHROPIC_API_KEY`, `TUTOR_MODEL`); it is off wherever the tutor is off. `INTERVIEW_AUDIENCES` (default `college,professional`) controls who may use it. Limits: 3 interviews per learner per day, 5 questions each, 2,000 characters per answer, 2-hour idle timeout, 90-day retention (purged by the scheduled delivery job). A learner must accept an in-app explanation (consent version 1, stored with the time) before the first interview. Each interview costs roughly 6 provider calls, so set a spend cap in the provider console.


## Skill Passport

No configuration needed. The passport is computed on demand from progress, trainer-reviewed work and certificates (nothing is stored except share links, as token hashes). A share link lasts 90 days by default (1 to 365), at most 3 active per learner, limited to courses the learner ticks. The public page `/passport/<token>` is noindex, sends no referrer and returns the same neutral message for unknown, expired and withdrawn links. Consider adding an edge rate limit (Cloud Armor) on `/passport/*`.


## Placement hub

No configuration needed. New permission `placement.manage` (academic head and all administrator roles; trainers, counsellors and finance do not have it). Staff add employers and openings at `/admin/placements`; opted-in learners browse and apply at `/learn/placements`; `/school/placements` is the public page (revalidates every 5 minutes). Employers have no login: staff relay shortlists to them outside the platform.


## Recurring timetables

No configuration. Operations staff (batches.manage) build weekly patterns per batch in the admin Batches page. Generated classes are ordinary `batch_sessions` rows, so attendance, learner schedules and the database clash constraints are unchanged. Add the year's holidays first so patterns skip them; holidays added later are flagged on the batch page for staff to resolve class by class.
