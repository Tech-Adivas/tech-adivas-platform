# Managing Director: weekly review

- Check actual cash by account against bank/cash records. Use **Check ledger balance reconciliation** for arithmetic consistency; investigate bank differences separately.
- Review receipts/payments for the month. Founder funding, loans and company transfers are separate from customer receipts/expenses. Historical money included in the opening baseline does not add cash again.
- Open forecast details, seven-day payments and overdue collections. Assign collection owners and inspect every unknown amount/date. The 30-day forecast includes confirmed collections and scheduled payments, with uncertain collections excluded; it is not a promise of collection.
- Review salary/rent/ElevateU/subscription obligations against actual invoices and payroll. Confirm whether November items are already paid before recording anything. No GST/TDS/EPF/ESI rate is assumed.
- Search History for unusual amounts, references and counterparties. Corrections require a linked, reasoned reversal, not deletion. Previously reconciled edits and opening-balance edits have no enabled workflow.
- Request the Excel-compatible CSV from History and check progress. It requires the configured background worker; the download expires in 24 hours and explicitly uses integer paise. Share only with approved reviewers.
- Review access with the operator and accountant. MD/admin/accountant scope is explicit. Approval thresholds, bank reconciliation locks, permission management and approval UI require further configuration/implementation.

Before production launch: review the source-ledger mapping and account split, school-payment links, migration report and actual restore evidence. The user-reported ₹3,00,000 baseline and named historical records are verification inputs, not instructions to post duplicate money.

The supplied revision-5 ledger has been dry-run reconciled, including all 12 prior settlements and five original audit records. Review the private reconciliation report; obtain a fresh revision at cutover because the legacy app may continue changing. The stored ₹3,00,000 balance matches the file; bank/account split confirmation remains a business check.

Use the 13-week/12-month details and the registers to review original due dates, month-only bills and fully paid fees. Overdue collections are excluded until a revised expected date is confirmed. MD scope was selected for `finance@techadivas.com`; no production grant has yet been applied.
