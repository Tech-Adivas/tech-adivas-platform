# Finance email review

The app includes a Gmail ingestion worker and a finance-only review queue. Initial requested mailbox: `adivyavanisri@gmail.com`. The address is deployment configuration, not a code default, and can be changed with a separately authorized mailbox later.

## What is implemented

- `scripts/finance-gmail-sync.mjs` reads Gmail using an operator-provisioned OAuth refresh token. It verifies the token belongs to the configured mailbox. It calls only GET endpoints on Gmail; it never sends, labels, deletes or marks messages as read.
- Exact approved sender addresses and a configurable Gmail query restrict which messages are considered. Sender text alone does not prove a bank alert is genuine. A person checks the source email and bank records.
- Bounded pages, a saved page token, per-mailbox worker lock, network timeouts, source-message uniqueness and conflict-safe inserts support scheduled retries. The default query rechecks seven days, including emails missed by a daily run; change the query for an initial backfill or an outage longer than that window. Batches continue on the next scheduled invocation. This is bounded polling, not Gmail push/history synchronization.
- Plain email text is stored as an escaped excerpt (up to 4,000 characters), with source mailbox/message ID. Links are not followed, HTML is not rendered, and attachments are not downloaded. No email text is sent to an AI provider.
- A conservative parser suggests one INR amount, a direction, reference and email date. Multiple amounts, bills, failed payments, refunds and OTP messages require manual checking. The email date may differ from the payment date. This parser is not a universal invoice reader or an LLM.
- Finance users can review a source, correct suggested fields, choose an account/category and save or dismiss it. Read-only accountants cannot save or dismiss. Approval and ledger posting are one transaction, with normal bank-reference duplicate checks, audit history and retry checks. The mailbox worker has no ledger posting permission.

## Connection and scheduling still required

No real mailbox was read during development. The tested mailbox and messages were synthetic. Gmail credentials, consent and a production daily scheduler have not been provisioned. The Gmail connection in the UI states this honestly.

1. Apply migration `075_finance_workflows.sql` through the normal migrator in staging, then review the result before a production rollout. Do not apply it directly to production from a development session.
2. Enable Gmail API in the company's Google project. Obtain the mailbox owner's OAuth authorization with **only** `https://www.googleapis.com/auth/gmail.readonly` and offline access. Store the client secret and refresh token in the deployment secret manager. Do not paste credentials in chat, commit them or put them in `NEXT_PUBLIC_*` variables.
3. Set `FINANCE_GMAIL_MAILBOX`, `FINANCE_GMAIL_CLIENT_ID`, `FINANCE_GMAIL_CLIENT_SECRET`, `FINANCE_GMAIL_REFRESH_TOKEN`, and `FINANCE_GMAIL_SENDERS` (comma-separated exact sender addresses). Set the mailbox variable on the web service too so the queue displays connection status. Approved senders are deliberately not guessed.
4. Optional settings: `FINANCE_GMAIL_QUERY` (default `newer_than:7d`), `FINANCE_GMAIL_MAX_PAGES` (default 10, valid 1–100), `FINANCE_GMAIL_PAGE_SIZE` (default 50, valid 1–100). These bound each job, not the size of the ledger.
5. Run `node scripts/finance-gmail-sync.mjs` as a job using a separate database role `adivas_finance_mail`, with only SELECT/INSERT on `finance_email_candidates` and SELECT/INSERT/UPDATE on `finance_email_sync`, schema usage and database connection. Migration grants those table permissions if the role already exists; otherwise the operator must grant them when creating it. Do not use the migrator or web credentials for the worker.
6. Schedule the job daily in Asia/Kolkata using the existing deployment scheduler. Configure retries and an alert on a nonzero job exit or stale sync time. No public webhook or unauthenticated cron endpoint is introduced.
7. When changing mailboxes, stop the job, authorize the new mailbox and rotate the three OAuth secret settings plus the mailbox address. Old source evidence stays attached to its original mailbox. Stop the scheduler and revoke the Google grant to disconnect permanently.

Gmail's readonly scope is classified as restricted. Confirm the consent application's publication/verification and any applicable data-handling assessment requirements before rollout; do not leave a production integration in temporary OAuth testing mode. Source: [Google Gmail scopes](https://developers.google.com/workspace/gmail/api/auth/scopes). Offline access uses Google's documented [OAuth server flow](https://developers.google.com/identity/protocols/oauth2/web-server).

## Remaining limits

PDF/image invoices, tax extraction, currency conversion, matching an email to an existing unpaid item, AI classification and automatic ledger posting are not implemented. Reviewers must check for an existing record before posting a new entry; identical bank references are blocked by normal ledger controls. Queue pagination shows pending items; saved/dismissed decisions remain in the database and Change history. A connection setup screen and retention/purge policy require deployment-specific decisions before live personal email is stored.
