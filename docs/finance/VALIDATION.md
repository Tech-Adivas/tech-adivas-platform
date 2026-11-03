# Actual verification — 3 November 2026

Final application checks use **Node 24.22.1**, the locked dependencies, Next.js 16.4.2 and PostgreSQL 17.11. No production database or account was used.

## Source and supplied data

- HANDOFF_README.md read before extraction. All **144/144** SOURCE_MANIFEST hashes matched; source extracted outside the school worktree. Archive identity/checksums are in `SOURCE-PROVENANCE.json` and `IMPLEMENTATION.md`.
- All **84 original domain tests passed** after adaptation of import paths only.
- Strict backup validation passed for version 1/revision **5**, five complete ordered audit revisions, unique IDs, date/amount rules, account/payment/plan/fee links and opening-settlement invariants.
- Actual import dry run passed: 1 account, 0 actual entries, 91 obligations, 12 prior settlements, 5 audit records, 93 per-record archival records. Current cash remains ₹3,00,000; historical settlements do not reduce it again. All 13-week/12-month forecasts match the original functions.
- The detailed real-data report and restoration report are **private files outside Git**. The original backup checksum remains `500b7c14df7aa2637383ab927bb4d9849541d5644c71d9f462318fc5fdb76a27`.
- Source actors and labels were preserved without inventing school identities. Bank balances/account classifications were not independently verified.

## Synthetic real-PostgreSQL validation

Machine-readable results:

- `postgres-scale-results.json`: database/runtime/dataset/concurrency/latencies and security results.
- `postgres-variable-scale-results.json`: second run with different dataset, page size, request count and concurrency.
- `postgres-export-results.json`: full dataset export generation/chunks/bytes/stream timing.
- `postgres-recovery-results.json`: custom-format backup/restoration and before/after totals.
- `scale-results.json`: earlier local embedded-engine volume regression; do not confuse it with real server concurrency.

Dataset: **1,100 employees, 110,000 students, 233,201 obligations and 232,102 transactions**. Student instalments and monthly salary histories link to synthetic stable identities. Every sample is clearly marked SYNTHETIC. The database is created in an official PostgreSQL 17 Alpine container bound to loopback; application traffic uses a limited `adivas_app` role and a ten-connection web pool.

Actual HTTP benchmark: **60 authenticated dashboard/history/student-register requests using ten distinct identities at concurrency 10**, with password/MFA sign-in. Latest measurements, including p50/p95/max and errors, are in the JSON report. Results are local development-server measurements; Cloud Run cold starts, Cloud SQL instance/storage/network capacity, TLS, production memory and expected peak usage are not represented. Concurrency 10 is provisional and must be confirmed with the company.

Independent database connections verified:

- Ten competing 6,000-paise settlements against a 10,000-paise obligation produced exactly **one** successful settlement.
- Ten retries of one idempotency key produced exactly **one** transaction.
- The limited web role was denied grant changes. A narrow owner-executed role-lock helper was necessary because PostgreSQL requires UPDATE privilege for `FOR SHARE`; the application still cannot mutate grants.
- A previously password-only academic identity received an explicit synthetic accountant grant: its old session was revoked, fresh sign-in required MFA setup, pre-MFA finance access was denied, post-MFA review succeeded, writes were denied and revocation invalidated the session again. These are HTTP/database assertions, not browser-supplied roles.

The first real-server attempt found a SQL CASE parsing issue, which was fixed. A subsequent ten-request concurrency run hit Docker's default 64 MiB shared-memory ceiling (8 HTTP 503 responses). The retained successful runs explicitly use **512 MiB shared memory**. This infrastructure requirement is documented; the failing run was not counted as a capacity pass.

## Browser workflow

Using the disposable synthetic PostgreSQL fixture:

- Existing school password and authenticator sign-in completed; Finance navigation opened the company application without another password.
- Desktop: saved a ₹123.45 receipt and verified the single matching row in server-side History.
- Mobile at 390×844: paid ₹250 against a ₹10,000 salary obligation; verified ₹9,750 remaining and the original 01/11/2026 due date. Dashboard cash/payment totals updated correctly.
- Sign out from the school-hosted finance screen returned to the existing school sign-in page.
- Official source logo, responsive navigation/forms and synthetic-data warning were visually inspected. Temporary viewport overrides were reset.
- A selector mismatch during testing was resolved using the actual accessible select controls. No fake login or browser role override was used.
- Real `school.techadivas.com` → `finance.techadivas.com` HTTPS handoff still requires staged domains/TLS and browser acceptance. Source/state/MFA/replay/expiry/revocation logic is tested at the database/service boundary.

## Checks and recovery

The current full regression summary and build/type-check status are recorded in `DELIVERY-CHECKS.json` after final checks. The final Node 24 run passed all **965 tests**, including finance-MFA, revocation and linked-settlement/reversal validation. Focused source/migration/financial tests passed. No unresolved financial test failure was suppressed.

The supplied real ledger is also imported into a disposable in-memory database for `--restore-check`, restored from an in-memory data-directory dump, and reconciled against all source records/audits/settlements/forecasts. It is never loaded into the synthetic web preview.

Synthetic PostgreSQL custom pg_dump is restored into a separate database and compared for account cash, transaction counts/amounts, obligations/settlements, audit rows, prior settlements, export progress/parts and identities. This is actual local recovery evidence. A managed Cloud SQL/PITR restoration using the intended production configuration remains a release gate.

## Reproduce

```sh
python3 scripts/verify-cashflow-export.py /private/path/Tech_Adivas_Cashflow_Source.zip
node --experimental-strip-types --test tests/finance-legacy-*.test.mjs
node --test tests/cashflow*.test.mjs
node scripts/cashflow-legacy-migrate.mjs /private/path/Tech_Adivas_Cashflow_Backup.json --report /private/path/reconciliation.finance-private.json
node scripts/cashflow-legacy-migrate.mjs /private/path/Tech_Adivas_Cashflow_Backup.json --restore-check --report /private/path/restore.finance-private.json
node scripts/cashflow-postgres-validation.mjs --keep
# Use the printed private synthetic fixture directory for export/recovery checks, then stop the owned fixture.
node scripts/cashflow-postgres-export-validation.mjs /private/tmp/codex-finance-synthetic-PID
node scripts/cashflow-postgres-recovery.mjs /private/tmp/codex-finance-synthetic-PID
```

Use Node >=24 for platform validation. The real financial input is never a committed test fixture. Source-supplied 84 tests and new migration fixtures are synthetic. Native Docker/loopback permission is required for the real PostgreSQL and local mock-server tests.

## Simple words and growth follow-up

The finance screens now use Money due, Past entries, Change history, Person or business, Business area and Check balances. The daily and weekly guides use the same words. Stored category values and original change details remain unchanged; display labels are separate. Technical record IDs and original saved change details remain available behind details controls.

All **24 focused financial/growth tests passed**, then the full **965-test suite**, production build and TypeScript checks passed. Tests page through every record using changing page sizes, cover more than 100 repeat plans, resume an export with different chunk sizes, and generate month-end dates beyond the former fixed 1,200-step ceiling. Repeat generation still refuses a date more than one year ahead. That is a safety rule, not a record-count limit.

The first new PostgreSQL run used 1,100 employees, 110,000 students, ten identities and 60 requests with **37 rows per page** (p95 about 128 ms, no errors). All 232,102 transactions exported with **733 rows per chunk**, producing 317 chunks with exact row totals. Recovery retained totals and access controls. Recovery includes one later browser-test receipt; the benchmark/export report counts describe their earlier snapshot.

The second run passed with **1,237 employees, 123,457 students, 260,523 transactions, seven identities, 43 requests and 29 rows per page** (p95 about 127 ms, no errors). Full settings are recorded in `postgres-variable-scale-results.json`; neither test dataset is an application limit. Both runs are local Docker/Next development measurements, not a production throughput guarantee.

Browser checks used synthetic data only: saved a ₹12.34 receipt through the renamed fields, loaded Change history from the database, inspected the phone layout at 390×844, and reset the viewport. No real ledger was placed in the web preview.

## Cash-flow guide review and new statement

See `CASHFLOW-GUIDE-REVIEW.md` for the source-linked functionality matrix and Indian design decisions. The current statement change passed **973 full tests**, including eight dedicated statement/format regressions. A 390×844 browser review verified phone navigation and table scrolling; recorded/estimated modes, lakh display, year navigation and actual statement CSV download were checked. `cashflow-review-scale-results.json` records 80 reads across dashboard/history/register/statement at concurrency 10, with 1,237 employees, 123,457 students and 260,523 transactions: no errors, local p95 about 297 ms, statement balance matching ledger. Earlier scale/export/recovery files retain their own timestamps and datasets.
