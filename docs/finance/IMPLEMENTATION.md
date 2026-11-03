# Company finance — implementation status, 3 November 2026

Feature branch `codex/company-cashflow` starts at `release-89` (`8ba56c6390f441c6efd5191f312d27ef050ecd2d`, whose commit message says “Record release 95”). Worktree: `/private/tmp/tech-adivas-finance`. The original checkout and unrelated uncommitted changes are preserved. No production data, permissions, hosting or DNS were changed.

## Verified inputs

The supplied ZIP was inspected before extraction; HANDOFF_README.md was read and treated as reference context. All 144 manifest-listed source files match their SHA-256 hashes, with no extra source files, duplicate paths, traversal or symlink entries. Reference extraction is outside this repository at `/private/tmp/tech-adivas-cashflow-reference`. Reproduce with `scripts/verify-cashflow-export.py`. The manifest declares source commit `45b283672eb06ca35802794bf2932dab095427fa`; verification covers the supplied manifest, without remote Git attestation.

The separate JSON backup has format `tech-adivas-cashflow`, version 1, revision **5**, exported 3 November 2026 at 12:33:38 IST. Revision 5 supersedes the handoff's observed revision 4 as the supplied migration input. It contains 1 opening account, 0 cash entries, 91 commitments, 12 pre-opening settlements and 5 ordered audit events. The stored opening balance totals ₹3,00,000 from 03/11/2026. Its account type/split and bank reconciliation remain unconfirmed. No ambiguous earlier ₹1K figure was turned into an adjustment.

Checksums:

- ZIP: `6d0921761a041de2fa5db44fb8193fcd31a10119afe6c0328a2e09c88675dc54`
- Original backup: `500b7c14df7aa2637383ab927bb4d9849541d5644c71d9f462318fc5fdb76a27`

The original files remain unchanged in Downloads. Financial reports are outside Git under `/private/tmp/tech-adivas-finance-private/`, mode 0600 in a private directory. No financial backup, normalized real ledger, actual audit payload or real-ledger fixture was added to Git.

## Architecture and reuse

The school platform uses Next.js 16.4.2 / React 19.2.6, PostgreSQL, Cloud Run/GCP, hashed session tokens, existing password/MFA flows and server-side school permissions. Existing Finance manages school fees/invoices, including immutable payments and refunds. Corporate and education surfaces already have separate routing/configuration. No applicable AGENTS.md was found.

Reused seven verified pure cash-flow domain modules and all **84** original synthetic calculation/validation tests. Their source checksums are recorded in `SOURCE-PROVENANCE.json`; test import paths alone were adapted. The original category/method catalogue and company logo are used by the new interface. Legacy `applyAction` remains a regression oracle; operational writes use normalized database functions. Sites trusted-header authentication, whole-document persistence, hosted secrets, the disabled requested-update route and the original Site hosting identity were not transferred into the school runtime.

## Working features

- Indexed account, transaction and obligation records; integer paise; server filtering and cursor pagination; materialized account balances updated atomically.
- Receipt/payment/transfer/funding/loan forms, distinct account/method/allocation fields, optional notes/reference, explicit pending/settled guidance, actual gateway fees and Indian display conventions.
- Cash dashboard, current-month receipts/payments, seven-day payments, overdue collections, forecast-completeness warnings, movement/category charts, **13 weekly and 12 monthly** forecast periods. Month-only bills reserve money from month start while their exact dates remain unknown. Stale collections remain excluded until their expected dates are revised.
- Atomic idempotent settlement, outstanding-balance checks, stable account-lock order, partial payments, linked reversals and actor audit. Full original transactions/audit are immutable. Transfer/historical reversals and imported linked-fee corrections remain blocked pending a complete correction workflow.
- Historical opening settlements have their own records, dates/months/notes and payment totals; they never become new cash movements. Existing prior-paid student fees and payroll remain visible in paginated registers, including fully paid, closed/cancelled and relieved records.
- Payroll/course/enrolment/joining-month/status/recurrence/billing/renewal/cancellation metadata retained. Original owner labels remain visible with nullable verified school-ID links. No employee or student identities are guessed from names or created by the importer.
- Explicit recurring schedules and idempotent bounded generation. Importing old schedules retains their existing finite obligations and recurrence IDs; it does not create indefinite repeats.
- Protected native/imported audit-history views with detail loaded on demand. Every original source audit ID/revision/actor/time/detail is retained unchanged, including original detail strings.
- Private resumable background CSV exports: PostgreSQL snapshot visibility, 1,000-row chunks, progress, spreadsheet-formula protection, streaming authorized downloads and 24-hour expiry. Amounts are labelled paise. Worker scheduling remains deployment configuration.
- School Finance navigation opens the application using the existing session; finance/super-admin sign-in can return to `/finance`. Optional dedicated finance surface and host-only, state-bound, single-use HTTPS sign-in handoff are implemented. No shared parent-domain cookie or duplicated password handler.
- Company-finance grants enforce MFA independently of the academic role. A distinct `mfa_verified_at` proves factor completion. Grant changes revoke existing sessions/handoff codes and retain immutable database-operator history. The web role cannot change grants. Finance sessions have an eight-hour maximum and staff-style idle expiry.
- Ledger arithmetic reconciliation and additive migrations 071/072/073/074. This does not match bank statements automatically.

## Access matrix

| Capability | MD | Administration | Accountant | No company-finance grant |
| --- | --- | --- | --- | --- |
| Review/dashboard/history/audit/export | Yes | Yes | Yes | Denied |
| Daily money/obligations/date revisions/schedules | Yes | Yes | Denied | Denied |
| Create opening account | Yes | Denied | Denied | Denied |
| Historical entry/linked reversal API | Yes | Denied | Denied | Denied |
| Edit opening balances, reconciled records or existing salary amounts | No enabled workflow | No | No | No |
| Grant/change company roles | Reviewed database operator, with revocation/audit | No web workflow | No | No |

The user selected all three scopes for `finance@techadivas.com`; the intended role is MD, which includes daily entry/review/export. This was exercised only in disposable synthetic fixtures. No real account grant was changed. Administration limits/spending approvals remain unconfigured; no approval thresholds or statutory rates were invented.

## Migration and reconciliation

`scripts/cashflow-legacy-migrate.mjs` validates the actual v1 backup and converts it to indexed records. It uses the verified source functions to compare cash, account balances, settled/outstanding commitments and all weekly/monthly forecast rows. Individual archival source records retain fields that are not operational columns. Original actors are retained as source identities rather than silently mapped to school users.

Default execution applies an import inside an isolated transaction, reconciles, then rolls back. Matching committed source/checksum retries are no-ops; changed/older source content, duplicate IDs, missing audits, broken links, invalid dates, over-settlement and reconciliation differences fail closed. Commit mode is restricted to explicitly named `*_finance_staging` databases. Production importing is intentionally disabled.

Actual revision-5 dry-run reconciliation passed. A separate in-memory restore check of the supplied data also compares all original record/audit contents, settlements, cash and forecasts after restoration. Real PostgreSQL pg_dump/pg_restore and volume exports use synthetic data only. See `VALIDATION.md` and the private financial reports.

## Configuration-dependent and unfinished work

1. Deploy a private staging finance service, configure exact HTTPS origins/shared identity database and worker scheduling, and verify the actual two-domain browser handoff. Local school login/MFA and desktop/mobile recording passed; real HTTPS cross-domain browser acceptance remains outstanding.
2. Map source owner/person/invoice identifiers to real authoritative school/payroll IDs through reviewed mappings. **School invoice payments are not yet automatically mirrored into the company ledger. Do not start parallel production entry.** Implement an atomic stable-payment-ID link/outbox after account/method mapping and pre-opening overlap reconciliation are reviewed.
3. Obtain a fresh backup/revision at cutover, freeze/reconcile intervening legacy writes and review the production migration report. Revision 5 is the supplied snapshot, not a live synchronization claim. A production migration/Cloud SQL restore/cutover must be reviewed separately.
4. Confirm account split/type, bank reconciliation policy, actual rent/electricity/invoice statuses, employee dates/final settlements, approval limits, accountant scope and permission/salary/account-edit procedures. Known facts remain source records without guessed adjustments.
5. Complete native correction UI, atomic correction of imported fee pairs, transfer/historical corrections, bank-statement matching/reconciliation locks, duplicate-review UX, commitment amount/status edits, reassignment through a friendly owner picker and recurring-template cancellation edits/reminder delivery.
6. The original manual billing-email parser and tests are preserved. Its review-queue UI/persistence and protected financial attachments are not integrated into the new application. Inbound Gmail OAuth/token storage/disconnect/review posting remain unimplemented. Existing school Gmail integration is outbound `gmail.send`; it is not expense synchronization.
7. Large legacy import progress/restart background jobs, native XLSX, advanced reports and production HTTP capacity testing remain. The current backup importer is bounded to 100 MB; full legacy forecasts are oracle-compared for bounded source datasets. Large normalized records are tested independently at the volume below.
8. No production deployment, DNS change, access invitation, bank connection, automatic tax/payroll liability calculation or money transfer was performed.

Latest DNS/HTTPS check still returned A `35.241.9.139`, no CNAME/TXT at the exact finance hostname, and a hostname-certificate mismatch. Provider-specific TXT names remain unknown; the original Site is unavailable to the connected Sites account (`project not found`). Preserve its hosting identity/private audience and school/email DNS until a reviewed cutover.

## Simple language and configurable work sizes

The site and daily/weekly guides now use simple words. Display labels are separate from saved categories/status codes, so the ledger, identifiers and original audit history are preserved. Lists use server cursors and configurable page sizes, including repeat plans. Exports use configurable chunk sizes and a resumable worker time budget. Repeat dates are derived from the selected date range without a fixed iteration ceiling. List indexes support growth; UI chart maxima are calculated once per dataset.

Employee/student totals and financial balances come from the database, not test fixture values. The synthetic scale runner now accepts different dataset sizes, concurrency and request counts. Per-request bounds and financial/security safeguards remain intentional. See the latest JSON reports and `VALIDATION.md`; these changes do not remove the outstanding production requirements above.

## Cash-flow guide review and redesigned workspace

See `CASHFLOW-GUIDE-REVIEW.md` for the source-linked control review. Added a twelve-month April–March cash-flow statement with recorded/estimated modes, opening/net/closing totals, explicit starting-balance additions, founders/loans/fees breakdown, uncertainty notes, rupee/lakh/crore display and a bounded statement CSV. A single database snapshot returns monthly aggregates; it does not send the ledger to the browser. Migration 074 adds an audited MD-only GST-basis declaration. The warm paper/red workspace uses Indian financial conventions and clearer daily actions. All prior production limitations above remain.

## Shared school UI and screenshot corrections

Finance now loads one ordered stylesheet entry from its layout and reuses the school UI components and Bootstrap layout utilities. Input/button sizing, joined year controls, navigation states and search rows have shared owners. The finance-only layout was removed from academic workspace CSS. See `UI-CONSISTENCY.md` for six-width geometry checks and desktop/phone screen results. Financial behavior is unchanged.
