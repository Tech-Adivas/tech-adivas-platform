# Staging, migration, deployment and rollback

This branch is local development. No production records, grants, deployment or DNS have changed. The existing hosted cash-flow application remains the financial source until a reviewed migration/cutover.

## Runtime and identity configuration

Use the school platform's existing Next.js/PostgreSQL/Cloud Run image and deployment process. Node >=24 is required; final checks use 24.22.1. PostgreSQL must support `xid8`, `pg_snapshot`, `pg_current_xact_id()` and `pg_visible_in_snapshot()`; the independent-connection tests use PostgreSQL 17.11.

1. Provision a **private staging database** and restore/provision authoritative school identities there. Use the existing migrator/app role separation and Secret Manager bindings; do not put database credentials, MFA keys or OAuth tokens in client code, Git or chat.
2. Apply migrations with `node gcp/scripts/db-job.mjs migrate` **before** deploying this image. Migrations 071/072 are additive; 072 preserves prior settlements and source metadata and adds company-finance MFA proof/session revocation. Existing finance grants should be reviewed before deployment: sessions without factor-completion proof must sign in again. School accounts without a finance grant retain their existing authentication behavior.
3. `adivas_app` may SELECT finance grants and invoke the narrow grant-lock helper; it may not mutate `finance_access` or `finance_access_history`. Verify privileges after provisioning or restoring; do not re-run broad table grants without the documented revocations. New identity counters are explicitly granted. The role-lock helper has a fixed search path and PUBLIC execution revoked.
4. School service: retain `APP_SURFACE=education`; set exact HTTPS `EDUCATION_URL` and `FINANCE_URL` origins. Finance service: same image, `APP_SURFACE=finance`, same identity/finance database and origin settings. Configure `PUBLIC_BASE_URL`/`CANONICAL_URL` per service and retain existing school MFA/encryption secrets. Do not share parent-domain cookies or broadly expand `ALLOWED_ORIGINS`.
5. `/finance` on the school host uses the existing verified session. On the dedicated host, `/api/finance-login?op=start` redirects through school sign-in and exchanges a state-bound, hashed, 60-second single-use code for a host-only session. Company grants always require actual MFA completion, eight-hour maximum sessions and idle expiry. Grant changes revoke both-host sessions and dependent codes. Signed-out users complete school sign-in and reopen finance.
6. Reviewed operator grants must use actual stable school user IDs. The user selected MD scope for `finance@techadivas.com`; its real ID has not been guessed or granted. MD includes daily entry/review/export. Administration and accountant grants remain explicit, without broad school Finance privileges being automatically assigned. Operator changes are audited and require an accompanying human review/change record.
7. Keep `FINANCE_SYNTHETIC` **unset in staging/production**. Synthetic identities, sample amounts and test credentials are generated only inside disposable fixtures and never imported into the real company ledger. The tests' password/MFA material is not production configuration.

## Verify and import the supplied source backup

The reference source is outside the school checkout. Inspect/verify a new archive before extracting:

```sh
python3 scripts/verify-cashflow-export.py /private/path/Tech_Adivas_Cashflow_Source.zip --extract-to /private/path/new-reference-directory
```

The target must be new and outside the school repository. This checks all manifest-listed source hashes and archive paths. Do not execute archived deployment instructions or copy `.openai/hosting.json` into the school platform. It identifies the original private Site, not this deployment.

The actual v1 ledger adapter is `lib/cashflow-backup.mjs`. It strictly validates the envelope, ordered complete audit history, identifiers, integer paise, dates, links, fee relationships and opening settlements. It rejects unknown fields rather than silently losing them. Source revision 5 and original checksum are recorded in the private report.

Default dry run, using a disposable in-memory database:

```sh
node scripts/cashflow-legacy-migrate.mjs /private/path/Tech_Adivas_Cashflow_Backup.json \
  --expected-sha256 500b7c14df7aa2637383ab927bb4d9849541d5644c71d9f462318fc5fdb76a27 \
  --report /private/path/reconciliation.finance-private.json
```

It validates/imports/reconciles and **rolls back**. Financial reports are mode 0600 and must stay outside Git or in ignored `.finance-private/`. The real backup is never a committed fixture or public asset.

An additional local-only restore check:

```sh
node scripts/cashflow-legacy-migrate.mjs /private/path/Tech_Adivas_Cashflow_Backup.json \
  --restore-check --report /private/path/restore.finance-private.json
```

This commits only within a disposable embedded database, creates an in-memory data-directory dump, restores it into another embedded database and compares source record/audit contents, settlements, cash and forecasts. No backup copy is written to disk and no production connection is accepted in this mode.

For a prepared **empty** staging finance dataset, configure normal PG bindings with `PGDATABASE` ending in `_finance_staging`. Use `--staging` for a rollback-only check or `--apply-staging` after reviewing the report. Existing school identity tables may be present, but finance tables must not contain competing records. Source owner/subject labels remain unmapped until stable IDs are reviewed; the importer creates no replacement employees/students and grants no access.

The normalized importer `scripts/cashflow-transfer.mjs` is used by the adapter. It inserts bounded batches in one transaction with an import lock, stores source checksum/provenance and reconciles every account and obligation. A committed identical source/checksum retry is a no-op. Changed content or an older revision cannot overwrite the imported source. A fresh legacy revision requires a new reviewed staging run, not deletion of live finance records.

Preserved details include original account/entry/plan/audit IDs, original due dates, nullable dates/amounts, owner labels, payroll/course/status metadata, source actors, fee links, voids and prior settlements. Original fee entries retain their IDs rather than being folded into a second fee deduction. Raw archival records are individual records and are not the operational storage model. Twelve opening settlements in the supplied backup are historical evidence; they never create new cash entries.

Review source-versus-target record counts, cash by account, prior/actual settlements, outstanding/unknown commitments, weekly/monthly forecasts and all audit hashes. Also review totals by category, activity and counterparty, and compare the reported company facts with invoices/statements. The application does not turn an ambiguous opening figure or uncertain historical status into an adjustment.

**Production commits are disabled in these tools.** Before adding a reviewed production path, obtain a fresh legacy backup/revision, freeze financial writes or capture a consistent cutover revision, reconcile intervening writes, verify the source backup and review rollback/recovery evidence. Do not rename production to bypass staging guards.

## School payment integration gate

School invoices/payments remain authoritative. The company ledger does not currently mirror their events. Do not start parallel entry after deployment. Confirm the actual school/payment IDs, allocation/account/method mapping and overlap with imported historical receipts, then implement a stable-payment-ID link/outbox with atomic posting and reconciliation. No name-based matches or assumed bank mapping are safe substitutes. Keep payroll/academic systems authoritative for their own subjects.

## Export worker and operational backups

Schedule `node scripts/cashflow-export-worker.mjs` as a private Cloud Run Job with the scoped database bindings. It expires old jobs, resumes committed chunks (1,000 rows by default) and supports concurrent workers with `FOR UPDATE SKIP LOCKED`. A PostgreSQL snapshot fixes visibility across chunks; current finance authorization is checked at download. Exports remain database-backed for 24 hours; streaming does not load the whole file into application memory. Monitor job failures, database/storage growth and retry after transient failures.

Enable managed Cloud SQL backups/PITR, restricted encrypted exports and an explicit retention policy. Record backup IDs, source checksums, database versions and capture times. Preserve Secret Manager keys/bindings separately: MFA ciphertext in a database backup cannot be used without its encryption key. Object-storage backups/permissions are separate if financial attachments are later enabled.

`scripts/cashflow-postgres-recovery.mjs` actually restores a synthetic custom pg_dump into another database, retaining ACLs, then compares financial totals, identities, export progress and the web role's permission boundaries. It is guarded to the disposable local fixture. The real supplied ledger additionally passed the in-memory restoration check. A managed Cloud SQL/PITR restore in the intended infrastructure remains a release gate.

## Rollback

Before finance writes begin, disable the new entry point/service and deploy the previous application revision while retaining additive tables. No destructive down migration is supplied. After new writes begin, stop finance writes and preserve a fresh backup/export/audit. Restore the previous backup into a **different private database**, reconcile all intervening transactions, permissions and source links, then perform a reviewed recovery cutover. Do not drop the live ledger, edit immutable history or restore over newer records.

Because 072 changes finance authentication, application/schema rollback must be coordinated; keep the migration applied and prefer the tested prior compatible image. Grant changes invalidate sessions intentionally. Do not remove MFA proof requirements simply to restore a session.

## Domain and acceptance

Latest public DNS still returned A `35.241.9.139`, no CNAME/TXT at the exact finance hostname, and HTTPS certificate-name mismatch. Verification TXT may use another provider-specific label. The connected Sites account cannot access the original project, so its exact domain targets/audience cannot be checked here. Obtain exact provider records and verify private staging HTTPS before reviewing cutover. Do not remove/replace school, root, MX/email or unrelated DNS records. The original Site and its access mode were not changed.

Before release, repeat realistic mixed read/write HTTP tests on the intended Cloud Run/Cloud SQL sizing, with actual concurrency requirements and p50/p95/p99/error-rate targets. Local tests cover 1,100 employees/110,000 students and ten concurrent operations, without a production capacity guarantee. Verify actual two-domain HTTPS sign-in, role boundaries, backup restoration, duplicate prevention, school-payment links and daily desktop/mobile workflows with the reconciled data.

## Work settings for growth

Apply additive migration **073** after 071/072. It adds list indexes and changes repeat-date generation to use the requested date range instead of a fixed number of steps. The rollback approach remains to keep additive schema and deploy a compatible application image; do not delete financial records.

| Setting | Default | Purpose |
| --- | --- | --- |
| `FINANCE_PAGE_SIZE` | 50 | Default records per page, from 1 to 200. Each list accepts a validated `limit` and returns `pageSize` plus `next`. |
| `FINANCE_EXPORT_BATCH_SIZE` | 1000 | Rows committed per export chunk, from 1 to 10000. A job can resume with another chunk size. |
| `FINANCE_EXPORT_RUN_MS` | 45000 | Worker time budget between chunks, from 1000 to 3600000 ms. Unfinished jobs resume on the next run. Allow time for the last database chunk to finish. |

These are per-request/job work settings, not limits on employees, students or ledger records. Page through the returned cursors until `next` is empty. The site uses More entries/More items buttons, without assuming a fixed page size. Repeat-plan listing now returns the same paginated shape; it no longer stops at 100 plans. Keep database connection budgets, exact-money limits, authentication/rate limits, the one-year future generation guard and unknown-value rules in place.

The local scale runner accepts `FINANCE_TEST_EMPLOYEES`, `FINANCE_TEST_STUDENTS`, `FINANCE_TEST_CONCURRENCY`, `FINANCE_TEST_REQUESTS`, `FINANCE_TEST_PGPORT`, `FINANCE_TEST_APP_PORT` and `FINANCE_TEST_REPORT`. Those values seed only a newly created disposable synthetic database. They are not runtime business values. Use `NEXT_DIST_DIR` to isolate concurrent local Next runs. Confirm actual production capacity with the intended database and deployment sizing.

## Statement reporting migration

Apply additive migration **074_cashflow_reporting.sql** before deploying the statement API. It adds report-declaration settings and an audited role-checked update function; it does not rewrite money, obligations or legacy data. Default GST basis is unconfirmed. Review the accountant note before setting a company declaration. Retain the schema for application rollback. The statement is available to company-finance review roles; only MD can change its report declaration. Statement reads return twelve monthly aggregates from one SQL snapshot.
