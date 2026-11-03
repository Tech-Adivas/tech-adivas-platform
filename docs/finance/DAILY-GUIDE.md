# Co-director: five-minute daily routine

Use only after the migrated opening accounts, identity links and school-payment integration have been approved. This branch is still staging work; avoid parallel production records.

1. Open **Company cash flow** from school Finance. On the dedicated finance website, use **Open with school sign-in**. Company-finance access must be granted explicitly.
2. Check **Cash actually available** and the account split. Expected collections are not available cash; cash is not profit.
3. Choose **Money received** or **Money paid** for settled money. Enter date, rupees, category, counterparty, account, allocation and method. Expand advanced fields only for reference/notes or an actual gateway fee. The gross gateway receipt less its fee equals the net bank credit. Never guess statutory amounts.
4. For a planned/uncleared payment, use **Add upcoming item** instead. Your account is the responsible owner for a new item; give the certainty and expected date. Imported items retain their recorded owners. Leave unknown amounts/dates unknown. Do not mark a pending UPI/cheque/gateway settlement as cash received.
5. Settle an upcoming item using its **Record collection/payment** action, not a separate unrelated entry. A partial amount leaves the balance due. Retry an interrupted save from the same form; do not create a fresh entry until History confirms whether it saved.
6. Review overdue items, seven-day payments and forecast-incomplete warnings. Revise an expected date with a reason; the original due date stays visible. Finish by checking History and the updated account balance.

Use **Salary & subscription schedules** only for confirmed repeats. Select monthly/annual/usage and first/last due dates; manually generate through an approved horizon. Previous dates are skipped on repeat generation. Reminder delivery and schedule cancellation edits are not live yet. Do not repeat Mahalakshmi's salary or assume historical electricity repeats.

If an entry is wrong, report its ID to the MD. Originals cannot be edited/deleted. The tested reversal API is MD-only; a correction UI and transfer/historical correction procedure still need implementation. If an account balance differs from its bank statement, report it; the ledger arithmetic check does not reconcile a bank statement.

Use **People, fees & subscriptions** for fully paid student fees, historical salary settlements, departed staff and finite recurring bills. Historical receipts/payments labelled included in opening cash are not posted again. A month-only bill reserves cash without inventing an exact due date; unknown amounts remain unknown. Imported owner labels are preserved until their real account IDs are verified.

Use **Audit history** to read original source revisions and new changes. Imported actors remain source actors; a display name never grants access. Company finance always requires an authenticator step, even if your academic role normally uses only a password. Permission changes sign you out so access is rechecked.
