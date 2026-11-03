# Company cash-flow implementation — 3 November 2026

This is a working, local feature increment, **not a production-ready completion of the full brief**. No production data, hosting, permissions or DNS were changed.

## Repository findings

- Base: remote `release-89`, SHA `8ba56c6390f441c6efd5191f312d27ef050ecd2d` (its commit message is “Record release 95”). Feature branch: `codex/company-cashflow`. Worktree: `/private/tmp/tech-adivas-finance`. Original checkout and its unrelated uncommitted files were preserved.
- No applicable AGENTS.md found. Read `docs/adivas/CSS.md`, existing migration runner, RBAC, MFA/session code, school collection/invoice/payment code, proxy, deployment instructions and tests.
- Next.js 16.4.2 / React 19.2.6; PostgreSQL adapter (`lib/platform.ts`); Cloud Run/GCP deployment. The older original checkout differed substantially and was not used as the implementation base.
- Existing Finance manages school invoices/payments. Strong sign-in, hashed session tokens, database account activation, MFA state, idle expiry, password-change enforcement and explicit school permissions already exist.
- Gmail integration is outbound-only (`gmail.send`, `lib/mailer.ts`). It is not expense synchronization. No inbound expense OAuth/review importer was found or added.
- `/workspace/sites/tech-adivas-cashflow` is absent. A bounded local search found an old spreadsheet template, not source. Connected Sites lists four other applications and does not expose the specified cash-flow app. Its current source, ledger, access configuration and reported 84 tests remain unverified. Source/export requested.
- Public check: `finance.techadivas.com A` returned `35.241.9.139`; queries at that name returned no CNAME/TXT. HTTPS certificate does not match that hostname. Provider-specific verification TXT might use another label; its required exact name/value remains unavailable. No DNS changed.

## Implemented

- Additive versioned migration `071_company_cashflow.sql`: individual indexed accounts, obligations, immutable transactions/audit, explicit access grants, recurrence schedules, short-lived login codes, migration provenance/raw legacy-audit storage and chunked export jobs.
- `/finance`: official existing logo, daily receipt/payment/transfer/funding/loan forms, account and method separated, allocation, collapsed notes/reference/actual gateway fee, pending-versus-settled explanation, dashboard, overdue/unknown warnings, conservative forecast, movement/category charts, weekly forecast detail, upcoming items/partial settlements, audited expected-date revisions, bounded search/cursor history, opening-account form restricted to MD, explicit schedules and export progress/download.
- Server checks session and company-finance grant on every operation. Request-size/origin checks use the existing JSON helper; authenticated API requests are rate limited. No browser-supplied role grants permissions.
- `finance_post` performs locks, idempotency, outstanding-balance checks, cash changes, obligation settlement and actor audit in one database transaction. Concurrent account transfers lock accounts in a stable order. Amounts are exact integer paise with per-record caps. Funding/loans/transfers stay out of customer collections. Gateway gross receipts, actual fees and net cash are distinct.
- Historical pre-opening entries can be posted only by MD, are visible, and do not affect current cash. No company records from the brief were inserted. The real opening split/date must be verified first.
- Immutable original transactions; MD-only linked reversals through the API, requiring a reason, restore net cash and reopen linked obligations. Transfer/historical reversals are deliberately refused. Opening edits, deleting/replacing records and reconciled-record edits have no enabled workflow.
- Explicit monthly/annual/monthly-usage schedules generate individual obligations idempotently through a bounded horizon. Existing historical expenses do not create recurrence. Unknown usage amounts remain unknown. Schedule creation and generation have UI actions; cancellation edits/reminder delivery are unfinished.
- Optional dedicated finance surface and single-use code exchange reuse the school identity/session database with host-only cookies; no shared parent-domain session cookie. Exchange rechecks activation, MFA, idle expiry, source-session existence and company grant. Browser state and short expiry prevent replay/login CSRF. No deployment performed.
- Accountant-readable ledger reconciliation compares stored account balances against opening amounts plus movements; this is **not bank-statement reconciliation**.
- Background Excel-compatible CSV export: immutable transaction snapshot captured using PostgreSQL `xid8`/`pg_snapshot`, 1,000-row resumable chunks, progress, spreadsheet-formula neutralization, authorized streaming download, requester/MD restriction, 24-hour expiry. Worker is a CLI/job in the same application; it must be scheduled before exports complete. CSV amounts are explicitly paise; no native XLSX authoring.
- Normalized staging importer with checksums, stable IDs, preserved raw legacy audit, exact record counts, account/obligation/totals reconciliation, default rollback, and repeat-import detection. It refuses nonempty targets and production database names. **The adapter from the unavailable original ledger is not implemented.**

## Role matrix

| Action | MD | Administration | Accountant | Other school roles without finance grant |
| --- | --- | --- | --- | --- |
| Dashboard/history/reconciliation/export | Yes | Yes | Yes | Denied |
| Daily receipts/payments/transfers/funding | Yes | Yes | Denied | Denied |
| Obligations/date revisions/explicit schedules | Yes | Yes | Denied | Denied |
| Create opening account | Yes | Denied | Denied | Denied |
| Historical entry/linked reversal API | Yes | Denied | Denied | Denied |
| Modify opening balance/accounts/salary amount after creation | No enabled workflow | No | No | No |
| Assign company-finance roles | Reviewed database operator only; web role cannot mutate grants | No | No | No |

MD is a company-finance grant, not an inferred school super-admin identity. Initial grants require a reviewed operator action with the correct stable school user IDs. Production grant administration UI and actor-linked permission-change workflow are unfinished. No spending thresholds were assumed; approval rules are not enabled.

## Validation and limits

Run from the feature worktree with its locked dependencies:

```sh
node --test tests/cashflow*.test.mjs
node --test tests/invoice-payments.test.mjs tests/audit-plan.test.mjs
node node_modules/typescript/bin/tsc --noEmit
node node_modules/next/dist/bin/next build --webpack
node scripts/cashflow-scale.mjs
```

Actual captured outputs and environment limitations are recorded in `VALIDATION.md`. The scale script uses only a disposable embedded database, includes no actual company/student/employee data, and never connects to production. It writes `scale-results.json`. The embedded engine serializes queued work: a passing test does not establish independent PostgreSQL connection concurrency or production capacity. Cloud SQL/Cloud Run staging HTTP load tests and a real Cloud SQL restore remain required.

## Unfinished / not safe to claim complete

1. Obtain the original cash-flow source and ledger; implement its actual adapter, verify the reported baseline/account split, user-supplied salaries/paid items/student dates, historical inclusion, payment links, identifiers, audit history and all reconciliation totals. No production migration or user facts were guessed.
2. Connect school invoice/payment events atomically to the company ledger using stable existing payment IDs and accounts. School fees remain authoritative. **Currently the new ledger does not automatically mirror school invoice payments. Do not begin parallel production entry: that risks duplicate financial records.**
3. Production/staging deployment and private access verification, finance TLS/domain verification/cutover, worker scheduling and real two-domain browser handoff. Obtain provider-returned DNS records before any change. Do not replace the existing cash-flow deployment blindly.
4. Confirm grant holders, accountant scope, approval limits/workflow, salary/permission/account-edit controls and bank reconciliation policy. UI for reversals, approvals, reconciliation locks, duplicate-review queue and permissions is unfinished; API reversal is tested.
5. Protected financial attachment uploads, inbound Gmail OAuth/token storage/disconnect/review queue, and clearly labelled manual bill import remain unimplemented. Outbound Gmail scope must not be broadened without a separate reviewed setup.
6. Background large legacy imports/reports, import progress UI, bounded paging beyond the first 100 upcoming items/schedules, history sorting/date/category filters, schedule end/cancellation edits and reminder delivery, multi-year forecasts and native Excel output remain unfinished.
7. Bank-statement matching, full pending gateway lifecycle/multiple settlements, cash refund UX and historical/transfer correction procedures need further work. No statutory liability calculations or tax rates are inferred.
8. Full authenticated desktop/mobile browser recording awaits approval for the disposable fixture grant; cross-domain HTTPS flow additionally needs configured staging origins. Non-privileged browser access denial was observed. Do not treat server/unit checks as browser verification.

The browser prototype, storage and API are connected, but these remaining integration and operational items prevent a safe production launch.
