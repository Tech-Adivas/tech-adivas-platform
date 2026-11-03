# Staging, migration, deployment and recovery

Do not run the following against production until the unavailable source has been mapped, a verified backup exists, reconciliation is reviewed and private access is verified. This branch does not cut over DNS or migrate production.

## Staging configuration

Use the existing GCP image/build and migration process, not Cloudflare/D1. Keep the school and finance service on the same school identity and finance database; do not provision competing employees/students. The current code assumes one company, with Education/Software Services/Shared allocations, not multiple legal entities.

1. Use Node >=24 in CI/containers as required by package.json. Install the committed lockfile. Local verification used Node 22.18.0; repeat on the production Node 24 runtime before release.
2. Use PostgreSQL with `xid8`, `pg_snapshot`, `pg_current_xact_id()` and `pg_visible_in_snapshot()` support (validate against the actual Cloud SQL version). Create a separate private staging PostgreSQL database using the existing migrator/app role separation. Apply all versioned migrations with the existing `node gcp/scripts/db-job.mjs migrate`. Do not modify a migration after it has been applied. The new migration is additive and grants its new identity counter explicitly. Revoke application mutations on `finance_access` (migration does this).
3. Supply existing server-side `PGHOST`, `PGPORT` where applicable, `PGUSER`, `PGPASSWORD`, `PGDATABASE`, pool settings through Secret Manager/service bindings. Never put credentials in client code or chat. Retain private network/Cloud SQL connection and existing MFA secrets/configuration.
4. School service: retain `APP_SURFACE=education`, set `EDUCATION_URL` to the exact HTTPS school origin and `FINANCE_URL` to the exact HTTPS finance staging origin. Finance service: same image, `APP_SURFACE=finance`, same origin values and shared database. Set appropriate `PUBLIC_BASE_URL`/`CANONICAL_URL` per service. Do not broaden `ALLOWED_ORIGINS` for sign-in: the handoff uses redirects and host-only cookies, not cross-origin credentialed fetch.
5. Validate both explicit origin settings as HTTPS origins without paths. Only configured origins can participate in handoff. `/finance` works inside the school host with its current verified session; the dedicated finance host uses `/api/finance-login?op=start`. Signed-out users first complete normal school sign-in and reopen finance. No password/MFA handler is duplicated on the finance surface.
6. Keep the existing hosted cash-flow app private and unchanged while staging is reviewed. Finance API rejects corporate/TCPS surfaces. Finance surface answers only the finance screen, cash-flow API, login handoff and health/robots plus existing static assets. School links are directed to the configured school origin.
7. A reviewed operator must bind actual school user IDs to `finance_access` roles (`md`, `administration`, `accountant`). Do not infer MD from email, display name, school role or the client. Record the operator/reviewer decision in the change record. The web database role cannot insert/update/delete grants. There is no production permission-management UI yet.
8. Confirm opening date, account names and split before the MD opens accounts. Existing cashflow company records must be imported/reconciled first; do not enter the reported ₹3,00,000 again merely because a form exists. No salary, student, tax, rent or ElevateU record is automatically seeded.

## Export worker

Run `node scripts/cashflow-export-worker.mjs` as a scheduled/private Cloud Run Job with the app's scoped database binding. It expires old jobs and processes up to 10,000 chunks per invocation. It runs outside an HTTP request. A job's snapshot excludes concurrent inserts, and each 1,000-row CSV part/cursor/progress update commits atomically. Restarting resumes the cursor; concurrent workers use `FOR UPDATE SKIP LOCKED`. Grant revocation stops queued exports; download also rechecks access. Monitor failures and invoke again after a transient database failure (last chunk rolls back). Do not call an export complete until status is `complete`.

Completed exports remain database-backed for 24 hours; streamed download does not load the whole file into application memory. Restrict database/backups as financial data. Budget export storage and worker frequency under a representative production load; object-storage retention can replace database parts in a later revision if needed.

## Existing ledger migration

The actual JSON ledger shape is unavailable. Do not write a heuristic adapter or silently normalize unknown fields. Obtain a source export/backup securely, identify its revision, opening accounts, historical inclusion, currencies/units, actors, links, partial settlements, recurrence and audit format. Determine the relation to existing school invoices before importing any receipts.

The prepared importer accepts **only** `tech-adivas-finance-normalized-v1`; it is not an importer for the uninspected legacy JSON format. Its field allowlist is in `scripts/cashflow-transfer.mjs`; a synthetic complete fixture is in `tests/cashflow-import.test.mjs`. Every row must supply the allowed fields, including defaults/nulls, as appropriate. Actor and owner IDs must already resolve to stable school identities, with explicit reviewed identity mappings where required. Original IDs, request keys, links and dates are retained. Original transactions must precede their reversals in the ordered input. Preserve legacy audit bodies in `legacyAudit` with stable IDs. Amounts must be exact safe integer paise; do not parse lossy floating rupees.

Use an empty database ending in `_finance_staging`, with schema and existing authoritative identities present. No fixture company records should remain there. Dry run:

```sh
node scripts/cashflow-transfer.mjs /secure/path/normalized-export.json
```

The command rolls back after checking all records. It requires a stable `sourceId`, source SHA-256 and independently reviewed `expected` counts/historical/transaction totals. It verifies materialized cash against opening amounts plus real movements, and obligation settlements against linked payments/reversals. Historical receipts/payments stay visible without affecting the opening baseline again. Review totals **by account, kind, allocation, month, counterparty and obligation**, not just the grand sum. Additional dimension-level source reconciliation still needs the real adapter.

Only after review, `--apply-staging` commits to that empty staging database. Repeating the same source/checksum is a no-op; a changed source or nonempty target fails closed. Production importing is intentionally disabled in this script. A reviewed production migration procedure must be added only after actual source/reconciliation and recovery evidence are available. Do not rename production to fool the guard.

## Backups and rollback

- Before any production schema/data change, take a managed Cloud SQL backup/PITR checkpoint and an encrypted restricted export. Record backup ID, database/version, source-ledger checksum and capture time. Freeze financial writes or capture a consistent source revision for comparison.
- Restore the backup into a separate private database, apply the candidate migration/import there, compare counts/cash/outstanding/historical/audit/link totals and have the MD/accountant review. Do not assume a successful backup command establishes recoverability.
- `scripts/cashflow-scale.mjs` actually dumps and restores a disposable PGlite data directory and checks transaction count/amount totals and account balances. This is local recovery evidence, **not proof of Cloud SQL/PITR restoration**. Test Cloud SQL restoration with the same reconciliation before production.
- Before finance writes begin, rollback can disable the new entry point/finance service and deploy the previous application revision. Leave additive tables in place; no destructive down migration is supplied. Existing school tables are unchanged.
- After new finance writes, do not roll back by dropping tables or restoring over the live database. Stop finance writes, preserve a fresh backup/export and immutable audit, restore the prior backup to a different database, reconcile intervening writes and obtain reviewed recovery/cutover approval. Preserve the original ledger's private access throughout.

## Domain cutover

Current check on 3 November: A `35.241.9.139`, no CNAME/TXT at the exact finance hostname, certificate-name mismatch. The existing Site is not in the connected account, so its exact provider validation records/access state are unknown. Obtain those exact names/targets from the owner provider; verify authoritative DNS and DNS propagation. Do not delete/change school, root, MX/email or other unrelated records. Do not point finance to this implementation while the old financial records and permissions are unverified. Stage HTTPS privately; verify login/state/replay/role boundaries and mobile workflows first. Only perform an explicitly reviewed domain cutover after backup and reconciled migration.

## Required production acceptance

Independent PostgreSQL connections and real HTTPS staging origins; record concurrency/user assumptions with the company. Repeat the financial tests, concurrent distinct/idempotent settlements, 100,000-student/1,000-employee volume, dashboard/search/index plans, API p50/p95/p99/error rates and Cloud Run/SQL instance/pool limits. Check backup restore, background exports, private access, school-to-finance navigation, both-host logout/reset revocation, and desktop/mobile entry. The local queued benchmark does not substitute for these checks.
