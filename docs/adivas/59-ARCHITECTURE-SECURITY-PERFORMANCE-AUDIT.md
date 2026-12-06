# 59. Architecture, security and performance audit

Date: 2026-11-13. Branch: release-102-polish. Method: read-only source review (no servers, no gcloud, no edits), existing `.next` build read for bundle sizes, one local PBKDF2 timing run. Anything I could not check is marked **not verified**.

Severity meaning. **Critical**: blocks the stated goal of about 5,000 concurrent sessions, or can cause an outage or data exposure on its own. **High**: should be fixed before significant growth or before the control is relied on. **Medium**: hardening and efficiency.

Overall: the security fundamentals are strong and consistently applied (deny-by-default RBAC, same-origin CSRF check, SameSite=Strict cookies, hashed session and reset tokens, atomic one-time claims, audited and hash-chained audit log, CSV formula escaping, magic-byte upload checks). No exploitable Critical security flaw was found. The Critical items are **scalability**: the deployed envelope and the hourly job design will not carry 5,000 concurrent sessions.

## Summary

| Severity | Count |
|---|---|
| Critical | 2 |
| High | 7 |
| Medium | 14 |

Top 5: (1) capacity envelope and every-page SSR, (2) serial N+1 hourly notify job in one HTTP request, (3) unbounded and synchronous fan-out (announcements, staff payloads), (4) missing indexes on hot lookup columns, (5) no MFA for most admin-level roles plus login availability limits.

---

## CRITICAL

### C1. Deployed capacity cannot serve about 5,000 concurrent sessions; every page is server-rendered on demand
Evidence:
- `gcp/DEPLOYMENT.md:226-227`: `--cpu=1 --memory=1Gi --concurrency=20 --max-instances=3`; `PG_POOL_SIZE=5` (line 224). That is at most 60 in-flight requests and 15 database connections in total. Live values **not verified** (no gcloud); the doc is the only source.
- `lib/platform.ts:11`: `max: Math.min(10, ...PG_POOL_SIZE...)`. The pool is hard-capped at 10 per instance, so raising the env var cannot fix it.
- `app/layout.tsx:18`: `export const dynamic = "force-dynamic"`. `.next/prerender-manifest.json` lists only 3 prerendered routes (`/_global-error`, `/apple-icon.png`, `/icon.png`) out of 100 `page.tsx` files. Every marketing page is rendered per request. Only `next.config.mjs` `Cache-Control: s-maxage=120` lets a CDN absorb it; whether Cloud CDN is actually enabled is **not verified**.
- Every authenticated API call runs `currentStudent()` (`lib/security.ts:14-36`): one 3-table join, plus a `user_roles` query for staff, plus a `last_seen` UPDATE once a minute. At 5,000 users at one call per 10 s that is about 500 calls/s, about 1,000 to 1,500 statements/s, against 15 connections.
- Cloud SQL tier: not documented in the repo (only `--availability-type=REGIONAL`, storage 20 GB). **Not verified.**
Impact: request queueing and 503s well before 5,000 sessions. Estimate (not load tested): the 60 in-flight ceiling is reached at roughly 100 to 300 rps for typical 200 to 500 ms handlers.
Remediation:
1. Raise to `--cpu=2 --memory=2Gi --concurrency=40 --min-instances=2 --max-instances=20` for the education service, and lift the pool cap (for example `min(20, ...)`) with Cloud SQL connection limit math (`instances x pool <= 80% of max_connections`); add PgBouncer or the Cloud SQL managed pooler if instances grow. (0.5 day)
2. Remove `force-dynamic` from the root layout and move the per-deployment site address to a runtime read in the specific routes that need it (metadata), or keep dynamic but confirm Cloud CDN honours `s-maxage` and cache the public pages (verify `Age` header). (1 to 2 days)
3. Cache the session lookup per request (it is already one query) and fold the `user_roles` read into the session query for staff. (0.5 day)
4. Run a k6 or Artillery load test at 1,000, 3,000 and 5,000 virtual users against `/api/portal login`, `/learn/home`, `/api/learn`, and the live-session join before sign-off. (2 days)

### C2. Hourly notify job is serial, N+1, and runs in one HTTP request
Evidence (`app/api/notifications/deliver/route.ts:21-26`): one POST runs `notifyReviewsDue`, `notifyInstalmentsDue`, `notifyFinanceDigest`, `leadReminders`, `sendReminders`, `sendEarlyWarnings`, `deliverMessages`, `deliverPending`, `flushOutbox` and two purges, sequentially.
- `lib/early-warning.ts` `sendEarlyWarnings`: loads every active enrolment (`SELECT ... FROM enrolments e JOIN students u ... WHERE e.active=1`, no LIMIT), then per enrolment runs `courseProgress` (2 queries: `enrolment` plus `progress`), and for anyone behind runs `circle()` (2 queries) and up to 3 `notify` calls. The overdue-work section repeats per work item, per learner, per guardian and trainer. Roughly 1 to 6 sequential queries per enrolment per hour.
- `lib/notifications.ts:20-25` `notify`: one INSERT per recipient in a loop, then `deliverPending(db, 20)` after every call that created anything.
- `lib/reminders.ts:25-48` and `lib/messaging.ts:81-90` `queueMessages`: per student, one prefs SELECT, then per channel a daily-cap COUNT and an INSERT (up to about 5 statements per student per class).
- No distributed lock: two overlapping invocations (Cloud Scheduler retry, or an hour that overruns) run the whole body twice; dedupe keys prevent duplicate notifications but not duplicate work.
- A single `try/catch` per section means one failure silently skips the remainder of that section (`early-warning.ts:60` `catch` after the whole body).
Impact (estimate, not measured): at 5,000 active enrolments, about 10,000 to 30,000 sequential round-trips per hour at 2 to 5 ms is 1 to 2.5 minutes of pure latency on an idle database, far more under daytime load and a 5-connection pool; Cloud Run's request timeout applies and the heartbeat (`health?jobs=1`) goes stale after 3 h.
Remediation:
1. Set-based SQL: compute "behind" with one query (enrolments LEFT JOIN a grouped `progress` count per student/course), and insert notifications with `INSERT ... SELECT ... ON CONFLICT DO NOTHING` (one statement per rule, not per recipient). (2 to 3 days)
2. Split into independent Cloud Scheduler jobs per concern (reminders, early warnings, finance digest, outbox flush) so a slow section cannot starve the others. (0.5 day)
3. Add an advisory lock (`pg_try_advisory_lock`) so only one run executes. (0.25 day)
4. Move `deliverPending` out of `notify` (the scheduled job already retries). (0.25 day)

---

## HIGH

### H1. Synchronous unbounded fan-out in request handlers
Evidence: `lib/announcements.ts:34-39`: an announcement to everyone loads every active learner (`SELECT id FROM students WHERE role='learner' AND active=1`) and then `notify()` does one INSERT per learner inside the HTTP request. With 50,000 learners that is 50,000 sequential statements on a 5-connection pool.
Impact: request timeout, a half-delivered announcement, pool starvation for everyone else.
Remediation: write a single `INSERT INTO notifications SELECT ... FROM students WHERE ...` (or enqueue a job row and let the scheduled worker fan out in batches of 1,000). (1 day)

### H2. Missing indexes on hot columns
Evidence: from a scan of `gcp/migrations/001-088` (125 `CREATE INDEX` statements; table definitions checked for primary keys). Not found:
- `sessions`: PK is `hash` only. Login runs `DELETE FROM sessions WHERE expires<?` on every sign-in (`app/api/portal/route.ts` login batch) and `DELETE ... WHERE student_id=? AND hash NOT IN (SELECT hash ... WHERE student_id=? ORDER BY last_seen DESC LIMIT 5)`. No index on `expires` or `student_id`, so each login scans the whole table (up to 5 sessions per account).
- `enrolments`: PK `(student_id, course_id)`; queries filter by `course_id` + `active` (`lib/gradebook.ts:17`, `lib/reminders.ts:45`, `lib/early-warning.ts`). No `course_id` index.
- `attendance`: PK `(session_id, student_id)`; per-learner lookups `WHERE a.student_id=?` (`lib/ops.ts:536`, `lib/guardians.ts:139`, `lib/privacy.ts:44`) cannot use it.
- `students`: only the unique email index; many filters on `role='learner' AND active=1` (`lib/announcements.ts:35`, `lib/ops.ts:577`, `lib/notifications.ts:35`).
- `assignment_submissions`: only a partial unique index on `(assignment_id, student_id) WHERE status='submitted'`; no `student_id` index (learner history).
- `quiz_responses` and `attempts`: no index found; **not verified** that queries on them are hot.
- `limits`: PK `key` only; the cleanup (`DELETE ... WHERE until<?`, `gcp/scripts/db-job.mjs:23`) scans, and nothing prunes `notifications` (see M9).
Present and good: `audit` (created, actor, action, resource), `notifications (user_id, created DESC)` and partial unsent index, `session_joins(student_id)` plus PK `(session_id, student_id)`, `batch_sessions (batch_id, starts)`, work and finance tables.
Remediation: new migration:
```
CREATE INDEX CONCURRENTLY sessions_student_idx ON sessions(student_id);
CREATE INDEX CONCURRENTLY sessions_expires_idx ON sessions(expires);
CREATE INDEX CONCURRENTLY enrol_course_active_idx ON enrolments(course_id) WHERE active=1;
CREATE INDEX CONCURRENTLY attendance_student_idx ON attendance(student_id);
CREATE INDEX CONCURRENTLY students_role_active_idx ON students(role) WHERE active=1;
CREATE INDEX CONCURRENTLY asub_student_idx ON assignment_submissions(student_id);
```
Confirm with `EXPLAIN (ANALYZE, BUFFERS)` against a seeded 100k-student database (the repo already has `scripts/cashflow-postgres-validation.mjs` as a model). (0.5 day)

### H3. Sign-in is CPU-heavy and the per-account limiter allows lock-out of any user
Evidence:
- `lib/passwords.ts:6` PBKDF2-SHA256 600,000 iterations. Measured locally (Node 22.18, Apple silicon): **151 ms per hash**. A 1 vCPU Cloud Run instance will be slower. That bounds login to about 5 to 7 per second per core; 3 instances give about 20/s. 5,000 learners joining a morning cohort within 4 minutes is borderline, and the hash blocks other work on the same instance.
- Each login: 2 `limited()` checks (each an upsert plus a select, so 4 statements), 1 user select, a 3-statement batch including a global expired-session delete (see H2).
- `app/api/portal/route.ts` login: `limited('login:'+email, 10)` per 15 minutes. Anyone can submit 10 wrong passwords for a victim's email and lock the account for 15 minutes; successful logins also consume the counter. `app/api/auth/route.ts` reset: 3 requests per hour per email, same effect on password reset.
Impact: login availability and targeted lock-out (harassment of a trainer before class).
Remediation: key the limit on `(email, ip)` for failures only (reset on success), keep a higher global per-email ceiling; use a faster path for already-verified sessions; ensure H2 indexes; scale instances per C1; optionally migrate to scrypt or Argon2id with equivalent cost only if CPU measured on Cloud Run is a bottleneck. (1 day)

### H4. Unbounded staff payloads
Evidence (`app/api/lms/route.ts`, GET `op=staff`, admin path): `SELECT * FROM enrolments`, `SELECT * FROM teaching`, `SELECT * FROM counselling`, `SELECT * FROM modules` (full lesson `content`), `SELECT id,... FROM assessments` (all), `SELECT user_id,role FROM user_roles`, plus `accounts` limited to 500 and the counsellor `accounts` query with no LIMIT. `lib/commercial.ts:81` loads `SELECT id,name FROM students` (entire table) to resolve names. `lib/gradebook.ts:17` returns all enrolled learners of a course.
Impact: response and memory grow linearly with learners (tens of thousands of enrolment rows per admin page load); also holds a connection and the Node event loop while serialising.
Remediation: paginate (cursor on `created,id`, 50 rows), fetch only needed columns (never `SELECT *` or module `content` in list views), resolve names with `WHERE id = ANY(?)` on the ids actually shown. (2 days)

### H5. Uploads and downloads are fully buffered in memory
Evidence: `app/api/files/route.ts:26-28` `await request.formData()` then `await v.arrayBuffer()` per file into `Uint8Array`; up to 25 MB per request (`lib/uploads.ts:15-17`); `lib/uploads.ts:226` `openFile` returns `storage.get()` bytes in full; `lib/storage.ts` GCS `get` reads the whole object. No signed URLs.
Impact: with concurrency 20 and 1 GiB memory (DEPLOYMENT.md), 20 simultaneous 25 MB uploads (body, parsed copy, `Uint8Array`, ClamAV chunks) approaches 1.5 GB: OOM kills the instance and every in-flight request on it.
Remediation: lower upload concurrency (separate Cloud Run service or `concurrency=4` for upload paths), stream downloads (`Response(body: stream)`), consider direct-to-GCS resumable upload with a short-lived signed URL and a post-upload scan/finalise step. (2 to 3 days)

### H6. MFA is off for most administrator-level roles
Evidence: `lib/mfa.ts:9-13`: `MFA_REQUIRED` unset means two-step is forced only for `super_admin` and `finance_admin` (`STRONG_SIGNIN_ROLES`). `admin`, `institute_admin`, `academic_head`, `md`, `director`, `manager` sign in with email and an 8-character password (`lib/passwords.ts:20`, minimum 8, 29-entry blocklist). `docs/adivas/21-DEPLOY-RUNBOOK.md:142` records this as a decision. `academic_head` holds `fees.approve`, `content.publish`, `videos.publish`; `admin` holds `permissions.grant` and `audit.read` (`lib/rbac.ts`). Live `MFA_REQUIRED` value **not verified**.
Impact: one phished or reused password gives fee approval, account creation (mayCreateRole) or student PII.
Remediation: the code is built and tested; set `MFA_REQUIRED=1` for at least `mfaRequiredRoles` (already scoped to administrator roles and not to learners), or extend `STRONG_SIGNIN_ROLES` to `academic_head` and `admin`/`institute_admin`. This reverses a recorded owner decision, so it needs the owner's explicit approval. Raise the minimum length to 12 for all staff roles. (0.5 day plus rollout)

### H7. No automated guarantee that new routes are guarded; guard style is mixed
Evidence: RBAC is enforced inside `lib/*` services (`requirePermission` appears in `ops`, `fees`, `leads`, `studio`, `quiz`, `policy`, `commercial`, `admissions` and others), while route files typically only call `sessionActor()`. Two legacy routes (`app/api/lms/route.ts`, `app/api/portal/route.ts`) use role checks (`isAdminRole`, `staffIdentity`) rather than the permission matrix. `lib/messaging.ts`, `lib/calendar.ts`, `lib/notifications.ts`, `lib/interview.ts` call no `requirePermission` (correctly: they act only on the caller's own rows, checked by `actor.id`). The inventory below shows no unguarded route, but nothing enforces it for the next route. `tests/authz.test.mjs` exists; whether it enumerates all route files is **not verified**.
Remediation: add a test that globs `app/api/**/route.ts` and fails unless each is on an explicit allow-list of public routes or its source imports an approved guard; migrate `lms` and `portal` admin actions to named permissions. (1 day)

---

## MEDIUM

### M1. CSP allows inline script
`next.config.mjs` csp(): `script-src 'self' 'unsafe-inline'` (and `'unsafe-eval'` only outside production). No nonce. Mitigating: the only `dangerouslySetInnerHTML` uses are `app/json-ld.tsx` (JSON with `<` escaped), `app/layout.tsx` (two constant theme scripts), `app/qr-code.tsx` and `app/school/certificates/credential-preview.tsx` (SVG from the QR library); no user-authored HTML or Markdown is rendered. Other CSP directives are tight (`object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`, `connect-src 'self'`). Remediation: nonce-based CSP in `proxy.ts` and move the two theme scripts to nonce or hashed inline. (1 to 2 days)

### M2. Learner and parent sessions last 7 days with no idle timeout or rotation
`lib/security.ts:11` `sessionTtlMs`: learner/parent 7 days absolute; staff 8 h plus a 1 h idle limit (`STAFF_IDLE_MS`). Session tokens are random 256-bit, stored as SHA-256 (good), cookie `HttpOnly; Secure; SameSite=Strict` (good). Remediation: add a 24 to 48 h idle limit for learners and parents; rotate the token on privilege or role switch. (0.5 day)

### M3. Password policy and storage
Meets the current OWASP PBKDF2-HMAC-SHA256 guidance (600,000 iterations, per-user salt, constant-time compare `equalHash`). Gaps: 8-character minimum and a 29-entry blocklist (`lib/passwords.ts:19`), no breach-corpus check. Remediation: 10+ characters, or check against a k-anonymity breached-password list at set time. (0.5 day)

### M4. Health endpoint is unauthenticated, unmetered and does database work
`app/api/health/route.ts`: `?deep=1` and `?jobs=1` run `SELECT 1`, a privilege check and a heartbeat read with no rate limit, and every response includes `K_REVISION`. Remediation: rate-limit deep checks per address (or require the Cloud Scheduler OIDC identity), omit the revision from public responses. (0.25 day)

### M5. Cron endpoint uses a single static shared secret
`app/api/notifications/deliver/route.ts`: `x-cron-secret` compared with `timingSafeEqual` (good), minimum length 24, returns 404 on mismatch (good). Weaknesses: no rotation story, secret appears in scheduler config. Remediation: Cloud Scheduler OIDC token verified against the service account, keep the secret as fallback. (0.5 day)

### M6. Virus scanning is optional by default
`lib/scan.ts`: without `CLAMAV_HOST` files are stored as `unscanned`; `UPLOAD_SCAN=required` is needed to fail closed. `docs` reference ClamAV as a sidecar. Live `UPLOAD_SCAN` and `CLAMAV_HOST` **not verified**. Good: type allow-list by magic bytes, zip inspection (count limit 1,000, size ratio checks), no SVG or HTML inline rendering, downloads as attachment with `Content-Security-Policy: default-src 'none'; sandbox` and `nosniff` (`app/api/files/route.ts`). `.html`, `.js`, `.sql` are accepted as text but only ever served as attachments. Remediation: set `UPLOAD_SCAN=required` in production and run the scanner as a sidecar. (0.5 day)

### M7. Payment webhook replay and freshness (for the real gateway)
`lib/gateway.ts:28-45`: HMAC over a field concatenation (not the raw body), constant-time compare. Only the Cashfree canonical string includes `timestamp`; no provider enforces a freshness window in `app/api/gateway/webhook/[provider]/route.ts`. Idempotency in `handleGatewayEvent` (`lib/online-enrolment.ts`) was not reviewed (**not verified**). Currently only the mock gateway exists (guarded by `GATEWAY_MODE=mock` plus an acknowledgement variable in production). Remediation before a real gateway: verify the HMAC over the raw request body, reject timestamps older than 5 minutes, keep the unique `(provider, provider_order_id/payment_id)` indexes as the idempotency key (they already exist: `payment_order_provider_order`, `payment_order_provider_payment`). (1 day)

### M8. Rate limiter design
`lib/network.ts` / `lib/security.ts:60` `limited()`: every check is an upsert plus a select (2 round-trips) against the primary database, run on hot paths (login, cashflow every request, audit list, events). Per-address limits collapse into one `gateway` bucket unless `TRUSTED_PROXY_HOPS=2` is set (documented in the runbook; live value **not verified**). `lib/bot-filter.ts` keeps its page-rate map in process memory per instance (best effort, acknowledged in its header). Remediation: single-statement `INSERT ... ON CONFLICT ... RETURNING count`; for high-volume anonymous traffic rely on Cloud Armor (rule 900 already exists per `docs/adivas/12`) rather than the database. (0.5 day)

### M9. No retention for notifications and the audit table; cleanup job is minimal
`gcp/scripts/db-job.mjs:23` cleanup removes expired sessions, old limits and password resets only. `notifications`, `message_outbox`, `email_outbox`, `ai_usage`, `video_views`, `events` have no pruning shown. Audit is intentionally append-only and hash-chained (`lib/audit-chain.ts`); plan partitioning or archival rather than deletion. Remediation: purge read notifications older than 90 days and sent outbox rows older than 30 days; partition `audit` by month. (1 day)

### M10. Error and log content
Good: clients get a generic message with a `ref`; stack goes to logs only (`app/api/_http.ts:17-24`, `lib/log.ts`). Residual: `lib/safe-input.ts` `dbProblem` logs the raw PostgreSQL `message`, which for type errors (SQLSTATE 22P02) can echo the submitted value; `api-failure` logs `fields`. Remediation: log code, table, column and constraint only. (0.25 day)

### M11. Calendar feed token in the URL
`app/api/calendar/route.ts`: `?token=` is the sole credential for the learner's `.ics` feed; URLs end up in access logs and referrers. Mitigations present: per-token rate limit, rotate and revoke endpoints, unknown token looks like a missing page. Remediation: document it as a bearer secret, keep it read-only and low-PII, expire tokens after 12 months. (0.25 day)

### M12. Dependency audit not performed
No `pnpm audit` or equivalent in `scripts/ci.sh` (steps: install, typecheck, validate, tests, e2e, build). I did not run an audit (no network use permitted). Observed pins: next 16.4.2, react 19.2.6, pg 8.23.1, zod 3.25.76, nodemailer `^10.0.15` (caret range), pdf-lib 1.17.1 (unmaintained upstream). Lockfile and `--frozen-lockfile` are used (good). Remediation: add `pnpm audit --prod --audit-level=high` to CI and enable Dependabot or Renovate. (0.5 day)

### M13. Frontend payload and Core Web Vitals risks (from the existing build; no Lighthouse run)
Measured from `.next` with gzip level 6 (browser-measured numbers **not verified**):
- Shared JS on every page: `framework` and `main` chunks `c16e5f71...js` (64 KB gz) plus `1308-...js` (68 KB gz) plus webpack runtime = **about 134 KB gz**, plus `polyfills-*.js` 112 KB raw / **39 KB gz** shipped to all browsers.
- Heaviest per-route extra JS (gz): `/admin/studio/preview` 108 KB, `/admin/studio` 107 KB, `/admin/questions` 93 KB, `/admin/invoices` 84 KB, `/admin/batches` 83 KB, `/admin/assessments` 79 KB, `/learn/gradebook` 79 KB, `/learn/course/[id]` 77 KB. Largest single route chunks (raw): `app/finance/page` 75 KB, `app/admin/studio/page` 68 KB, `app/admin/questions/page` 62 KB.
- CSS: the client-reference manifest for `/school` lists 15 stylesheets, **614 KB raw, about 114 KB gz** (largest 119 KB and 96 KB raw), render-blocking; `/learn/home` lists 18. `app/styles/index.css` is a single global entry, so marketing pages carry admin and workspace rules. Static output: `.next/static` 3.8 MB total, 904 KB of it CSS.
- Images: 0 imports of `next/image`, 9 raw `<img>` tags. `public/brand` is 4.7 MB including `original-logo.png` 1.44 MB, `certificate-a4-300dpi.jpg` 1.18 MB, `finance-company-logo.png` 417 KB, `tcps-logo.png` 353 KB (the certificate and invoice assets are probably PDF-only; which pages actually load the big logos is **not verified**).
- Fonts: five Manrope WOFF weights (about 41 KB each, 205 KB) via `@font-face` with `font-display: swap` (`app/styles/shared.css:2-6`), no preload (layout shift risk); `NotoSansTamil.ttf` 341 KB (use **not verified**).
- Two small inline blocking scripts in `<head>` (`app/layout.tsx:28`), a theme and brand flash guard: acceptable.
Remediation: split CSS so marketing, workspace and admin load separate bundles (or adopt CSS modules per route group); lazy-load studio, question and invoice editors with `next/dynamic`; serve images through `next/image` with explicit width and height; preload the two critical Manrope weights and subset or convert the rest to WOFF2; drop legacy polyfills (set browserslist to modern evergreen). (3 to 5 days)

### M14. Observability and capacity evidence gaps
No load-test result, no documented Cloud SQL tier, no SLOs, no slow-query logging evidence in the repo; `tests/load-ts.mjs` is a loader, not a load test. Without these, C1 numbers remain estimates. Remediation: enable Cloud SQL Query Insights and `log_min_duration_statement=250ms`, publish p95 targets, and keep a recurring load-test script in CI nightly or pre-release. (1 day)

---

## RBAC route inventory (all 47 `app/api/**/route.ts`)

Common guards for every route: `sameOrigin` via `readJson` (POST bodies, 8 KB default) and `json()` sets `Cache-Control: private, no-store`; the engineering surface returns 404 for non-public routes (`proxy.ts`); the finance surface exposes only five paths. "Svc" means the permission or ownership check lives in the named `lib` service. Object-level checks were verified for files, gradebook, lms reports and assessments; for the others the guard was identified at service level but the individual object checks were sampled, not exhaustively traced.

| Route | Methods | Guard | Notes |
|---|---|---|---|
| academic | GET POST | session + svc (`academicCourses`, `assessmentCentre`, `assessmentTransition`) | learner self-only enforced in `readGradebook` |
| admissions | GET POST | session, `limited`, svc `requirePermission` | |
| ai | GET | session, svc `usageReport` | |
| announcements | GET POST | session + svc (`announcements.post`, own-author removal) | fan-out issue H1 |
| ask | GET POST | public, `limited` x4 | public assistant |
| audit | GET | session + `audit.read` (svc), `limited` | CSV export capped at 5,000 rows, formula-escaped |
| auth | GET POST | public: reset request/complete (limited, uniform response); session: MFA; `permissions.grant` for admin MFA reset | self-reset blocked, role hierarchy via `mayCreateRole` |
| brochure | GET POST | public download, staff upload via svc | |
| calendar | GET POST | token feed (rate limited) or session | |
| cashflow | GET POST | session + finance grant in svc (`grant.role==='accountant'` blocks writes), `limited` 120/min | MFA-bound finance session (`lib/cashflow-auth.ts`) |
| certs | GET POST | public verify (`limited`) or `requirePermission` | |
| challenge | GET POST | public, `limited` | |
| commercial | GET POST | session + `commercial.*` | `SELECT FROM students` unbounded (H4) |
| corporate-queries | GET | session + named viewer + admin role, read-only DB user | |
| courses | GET POST | session + `courses.*` svc | |
| desk | GET | session + permissions in svc | |
| diagnostic | POST | public, `limited` | |
| e | POST | public, `limited`, 512 B body, honours DNT/GPC | |
| enrol | GET POST | public, `limited`, mock gateway only | |
| exports | GET | session + `progress.read`/`leads.read_all` svc, trainer scoped to own batches | CSV formula-safe |
| fees | GET POST | session + `fees.*` svc, maker-checker | |
| files | GET POST DELETE | session; `sameOrigin`; owner or course-scoped staff; trainer limited to `teaching` | 404 not 403 on denial (no existence leak) |
| finance-login | GET POST | `sameOrigin`, `limited`, current session with finance grant | |
| gateway/webhook/[provider] | POST | HMAC signature, `limited` 600/min | see M7 |
| guardians | GET POST | session + `guardians.manage` / guardian ownership svc | |
| health | GET | public | see M4 |
| interview | GET POST | session, own rows, `limited` | |
| leads | GET POST | public create (`limited`), staff via `leads.*` | |
| learn | GET POST | session, ownership checks in svc | |
| lms | GET POST | `staffIdentity` / `currentStudent`; `isAdminRole`; `teaches()` and `canReport()` object checks | legacy role-based; H4, H7 |
| messaging | GET POST | session, learner-only prefs, own rows | |
| notifications | GET POST | session, own rows | |
| notifications/deliver | POST | shared-secret header, 404 otherwise | see M5 |
| ops | GET POST | session + `requirePermission` (attendance, batches) | |
| outbox | GET | session + svc | |
| parent | GET | session + verified guardianship svc | |
| policy | GET POST | public read, staff write via svc, `limited` | |
| portal | GET POST | public: login, enquiry; session: password, complete; `isAdminRole` for `admin-*`; `mayCreateRole`; version checks | legacy role-based; H7 |
| profile | GET POST | session, own record, data export | |
| question-coverage | GET | `content.approve` svc | |
| quiz | GET POST | session + `quizzes.*`, trainer course scoping | |
| recommendations | GET POST | `requirePermission` | |
| studio | GET POST | session + academic approver svc, maker-checker | |
| tutor | GET POST | session, `limited`, AI usage caps | |
| verify | GET POST | public, `limited` | |
| video | GET POST | session + `videos.*`, 404 while feature off | |
| work | GET POST | session, ownership and reviewer scope svc | |

Result: no route found without an authentication, permission, ownership or secret check appropriate to its purpose. Public routes (ask, brochure, challenge, diagnostic, e, enrol, leads, verify, policy read, certs verify, health, auth reset) all have rate limits except `health`.

## What was checked and found sound
- CSRF: `lib/origin.ts` requires an `Origin` header equal to the forwarded host; missing Origin is rejected; cookies are SameSite=Strict. No state-changing GET found (not exhaustively proven).
- Input handling: `readJson` caps size, requires JSON content type, rejects control characters (`cleanStrings`), and all SQL is parameterised via `?` placeholders (`lib/platform.ts` `parameterise`); no string-built values observed in the files reviewed. Validation helpers in `lib/validate.ts`.
- Reset flow: 256-bit token, hash stored, 30 minute expiry, atomic one-time claim, newer request invalidates older, sessions revoked on completion, uniform response whether or not the account exists, password rules checked before the link is consumed, `PUBLIC_BASE_URL` required in production (no Host-header poisoning).
- MFA (`lib/mfa.ts`): RFC 6238 TOTP, AES-256-GCM at rest, replay-safe atomic step update, 8 attempts per 15 minutes, recovery codes hashed and single-use, break-glass reset audited.
- Sessions: at most 5 per account, staff idle expiry, finance sessions need verified MFA.
- Exports: `csvCell` neutralises `= + - @ TAB CR`; audit export does the same.
- Secrets: DB and admin passwords via Secret Manager (`--set-secrets` in DEPLOYMENT.md); no `.env` or key files tracked (`git ls-files` check); container runs as non-root (`USER nextjs`). Note: `git ls-files` lists `content/da/src/sql-keys/*.json` (answer keys), which are content, not credentials.
- Statement timeout 15 s and connection timeout 10 s on the pool (`lib/platform.ts:11`).

## Prioritised remediation table

| # | Severity | Item | Effort | Owner area |
|---|---|---|---|---|
| C1 | Critical | Raise Cloud Run and pool limits, fix `force-dynamic`, confirm CDN, load test to 5,000 | 4 to 5 days | platform |
| C2 | Critical | Rewrite hourly job as set-based SQL, split jobs, add advisory lock | 3 to 4 days | backend |
| H1 | High | Batch notification fan-out (single INSERT SELECT or queued job) | 1 day | backend |
| H2 | High | Add 6 indexes (sessions x2, enrolments, attendance, students, assignment_submissions) | 0.5 day | database |
| H3 | High | Login limiter by (email, ip), failed-only counting, DoS-safe; capacity for PBKDF2 | 1 day | security |
| H4 | High | Paginate and slim `lms` staff payload, commercial names, gradebook learners | 2 days | backend |
| H5 | High | Stream uploads and downloads; lower upload concurrency or signed URLs | 2 to 3 days | backend |
| H6 | High | Enforce MFA for admin-level roles; 12-character staff passwords (needs owner approval) | 0.5 day plus rollout | security |
| H7 | High | Route guard coverage test; move legacy `lms` and `portal` to permissions | 1 day | security |
| M1 | Medium | Nonce-based CSP, drop `unsafe-inline` | 1 to 2 days | security |
| M2 | Medium | Learner idle timeout, token rotation | 0.5 day | security |
| M3 | Medium | Password length and breach check | 0.5 day | security |
| M4 | Medium | Rate-limit and trim health endpoint | 0.25 day | platform |
| M5 | Medium | Scheduler OIDC for the cron endpoint | 0.5 day | platform |
| M6 | Medium | `UPLOAD_SCAN=required` with ClamAV sidecar | 0.5 day | security |
| M7 | Medium | Raw-body HMAC and timestamp window before real gateway | 1 day | payments |
| M8 | Medium | Single-statement limiter; Cloud Armor for anonymous floods | 0.5 day | platform |
| M9 | Medium | Retention jobs and audit partitioning plan | 1 day | database |
| M10 | Medium | Stop logging raw database messages | 0.25 day | backend |
| M11 | Medium | Calendar token expiry and handling note | 0.25 day | backend |
| M12 | Medium | `pnpm audit` in CI, Dependabot | 0.5 day | devops |
| M13 | Medium | CSS split, lazy editors, `next/image`, font preload, drop polyfills | 3 to 5 days | frontend |
| M14 | Medium | Query Insights, slow-query log, SLOs, recurring load test | 1 day | platform |

Suggested order: H2 and C1 item 1 first (hours, low risk), then C2 and H1 (they dominate load at growth), then H3 and H6, then the rest.

## Not verified
Live Cloud Run settings (cpu, memory, concurrency, instances), Cloud SQL tier and connection limit, whether Cloud CDN and Cloud Armor rules are active as documented, live values of `MFA_REQUIRED`, `UPLOAD_SCAN`, `CLAMAV_HOST`, `TRUSTED_PROXY_HOPS`; dependency vulnerability status; Lighthouse or real-user Web Vitals; `handleGatewayEvent` idempotency; whether `tests/authz.test.mjs` covers every route; every individual object-level check in every service (sampled, not exhaustive).
