# 31. TCPS database role (adivas_tcps)

Status: prepared, NOT applied. Nothing here has been run against production. Owner approval is needed for the steps in section 4.

## 1. Why
The TCPS website (Cloud Run service `adivas-tcps`, `APP_SURFACE=tcps`) shares the database `adivas_education`. Today it connects as `adivas_app`, which can read and change almost every table (learners, sessions, audit). The TCPS site only needs to read fee amounts and store enquiries, so it gets its own role, `adivas_tcps`, limited to that. The shared database stays.

## 2. What a TCPS request can touch (traced from the code)
| Request | Database access |
|---|---|
| TCPS pages, layout, sitemap, robots, icons, not-found, error | none, except course pages: `course_fees` (lib/public-fees.ts). Course content is static (lib/sites.ts); sitemap on tcps has no query. |
| proxy.ts | none (no sessions, no audit) |
| GET /api/health | none. `?deep=1` and `?jobs=1` read audit privileges and `job_heartbeats`, so they report 503 for this role: do not use them on adivas-tcps. |
| POST /api/leads (create only; every other action returns 404 on tcps) | `limits` (rate limit), `courses` (id, title), `leads` (insert, duplicate lookup, repeat-request update), `contact_verifications` (only when a token is sent), `email_outbox` (queue and send staff and confirmation e-mails) |

Code change: counsellor assignment (which read `students` and wrote `notifications`) is skipped on the tcps surface. The scheduled job (`leadReminders`, run with the full application role) now calls `routeTcpsLeads`, which assigns unowned TCPS leads (last 7 days, up to 50 per run) to the least-loaded counsellor and notifies them. Effect: a TCPS lead is assigned within the job interval instead of instantly; the staff e-mail still goes out at once.

## 3. The grants (gcp/scripts/grant-tcps-role.mjs is the source of truth)
| Table | Privileges | Needed by |
|---|---|---|
| course_fees | SELECT (course_id, amount) | public fee display |
| courses | SELECT (id, title) | course check and title in createLead |
| limits | SELECT, INSERT, UPDATE | limited() rate limiting |
| leads | INSERT; SELECT (id, message, phone_norm, interest_course_id, status, request_type, priority, organisation, place, email, email_verified); UPDATE (updated, message, request_type, priority, organisation, place, email_verified) | createLead insert, duplicate check, repeat request |
| contact_verifications | SELECT (id, channel, target, verified_at, consumed); UPDATE (consumed) | consumeEmailToken |
| email_outbox | SELECT, INSERT, UPDATE | queueLeadEmails, flushOutbox |

Plus USAGE on schema public and CONNECT on the database. No sequences, no functions, no DELETE, TRUNCATE, REFERENCES or TRIGGER, no CREATE on schema public, and no default privileges, so new tables are not granted. Not granted: students, sessions, guardianships, notifications, audit, audit_seq_seq, settings, and the rest. The role must have no group memberships (the check fails if it inherits from `adivas_app`).

Note: functions in schema public are executable by PUBLIC by default in PostgreSQL; the script only removes explicit grants to the role. None of those functions is data-bearing.

Tests: `tests/tcps-role.test.mjs` applies all migrations on PGlite, applies the script, then runs the real `createLead` as the role and proves forbidden statements fail.

## 4. Production steps (each needs owner approval)
Variables: project, region and instance as in the GCP deployment record (docs/adivas/09-GCP-DEPLOYMENT-RECORD.md).
1. Deploy the image that contains this change first (so the TCPS service no longer routes leads and the job does). Confirm release health with the usual smoke checks.
2. Create the database user (password never printed):
   `PW=$(openssl rand -base64 30 | tr -d '\n'); gcloud sql users create adivas_tcps --instance="$LMS_SQL" --password="$PW"`
3. Store it: `printf %s "$PW" | gcloud secrets create adivas-tcps-db --data-file=-; unset PW`, then `gcloud secrets add-iam-policy-binding adivas-tcps-db --member=serviceAccount:<adivas-tcps service account> --role=roles/secretmanager.secretAccessor`.
4. Allow connecting: as the migrator, `GRANT CONNECT ON DATABASE adivas_education TO adivas_tcps;` (one statement through psql or the job; the script does not do it).
5. Apply, through the migrate job: `gcloud run jobs execute adivas-school-migrate --region="$LMS_REGION" --wait --args=gcp/scripts/grant-tcps-role.mjs,apply` (the job's command is `node`; if it is fixed to `db-job.mjs`, update the job's `--command=node --args=...` for this one run and restore it afterwards).
6. Verify the grants: same job with `--args=gcp/scripts/grant-tcps-role.mjs,check`. It must end with "adivas_tcps matches the list exactly".
7. Switch the service: `gcloud run services update adivas-tcps --region="$LMS_REGION" --update-env-vars=PGUSER=adivas_tcps --update-secrets=PGPASSWORD=adivas-tcps-db:latest`. This creates a new revision; the old one stays for rollback.
8. Verify: `node scripts/smoke-tcps.mjs` against the TCPS address (pages, fees, a test enquiry), then confirm in the admin Leads screen that the enquiry arrived (marked tcps) and is assigned after the next scheduled job run. Check the Cloud Run logs of adivas-tcps for "permission denied" (there must be none).
9. Re-run `check` after every migration release: new tables are never granted, so it should keep passing.

## 5. Rollback
Send traffic back to the previous revision (`gcloud run services update-traffic adivas-tcps --to-revisions=<previous>=100`) or set `PGUSER=adivas_app` and the old password secret again. The role and secret can stay unused, or be removed with `gcloud sql users delete adivas_tcps` after `REASSIGN`-free cleanup (it owns nothing). Leads created meanwhile are normal rows and need no repair.

## 6. Known limits
The role can still insert unlimited spam leads within the rate limiter's protection (6 per hour per address) and can read the lead columns listed above (names of columns, not other prospects' phone numbers beyond `phone_norm` and `email`, which the duplicate check needs). A compromised TCPS service could therefore read prospect phone numbers and e-mails but not learner, staff, session or audit data, and cannot alter or delete anything except as listed.
