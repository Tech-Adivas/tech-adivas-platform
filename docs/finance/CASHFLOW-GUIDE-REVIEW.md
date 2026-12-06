# Cash-flow review and Indian business design

Reviewed on 3 November 2026 against [business.gov.au: Set up a cash flow statement](https://business.gov.au/finance/cash-flow/set-up-a-cash-flow-statement). The reference informs the statement structure, not Indian tax treatment.

| Guide control | Result in this application |
| --- | --- |
| Opening balance | Monthly carry-forward; account starting balances added mid-month appear separately. |
| Money in and out | Recorded monthly totals; founders, loans and payment fees have separate breakdowns. Transfers and pre-opening history are excluded from new cash. |
| Net change and closing | Exact paise arithmetic, with unknown balances left unknown. |
| Actual or estimated | Recorded-only and include-estimates views; each month is labelled. |
| Explain estimates | Visible assumptions; missing information and excluded collections are counted. |
| State GST treatment | Unconfirmed by default. MD-only declaration and accountant note, saved in change history. No tax is calculated. |
| Look for payment cycles | April–March statement, year navigation and monthly breakdown; no invented seasonal adjustment. |
| Plan ahead | Existing due items, partial payments and conservative forecasts; statement adds monthly cash visibility. |

The [Indian financial year](https://ies.gov.in/arthapedia/concept/financial-year-fy-or-fiscal-year) runs April–March. The interface uses that period without treating this report as a statutory tax return.

## Implemented design

- A clear daily overview, compact navigation rail and large money-in/out actions.
- Official company logo and red brand; warm paper background and restrained ledger-inspired details. No religious, regional or festival assumptions.
- Indian rupee grouping, full rupee amounts and statement display options in lakh/crore. Display rounding never changes paise calculations.
- DD/MM/YYYY dates, India Standard Time, April–March year picker and familiar payment methods including UPI, NEFT, RTGS and IMPS.
- Cash available is separate from expected money. Labels use simple English. Tables retain exact amounts, clear headings and keyboard-accessible horizontal scrolling on phones.
- Recorded and estimated figures are distinguished by text as well as colour. Unknown amounts remain blank or explicitly unconfirmed.
- Statement CSV download uses exact rupee decimals, carries the GST declaration/assumptions and protects free-text spreadsheet fields. Test downloads have a test filename and explicit test-data marker. Existing full-ledger background export remains separate.

## Validation

- Eight statement regressions cover monthly totals/carry-forward, fees/reversals/transfers, partial settlement forecasts, unknown balances, financial-year selection, exact display/CSV decimals and permission/audit rules.
- Existing source and financial regressions remain in the full suite. Current final counts are in `DELIVERY-CHECKS.json`.
- `cashflow-review-scale-results.json`: 1,237 synthetic employees, 123,457 students, 260,523 transactions; ten authenticated identities; 80 mixed dashboard/history/register/statement reads. No errors; local p95 about 297 ms. Statement closing matched the live ledger. Local development measurements do not establish Cloud Run/Cloud SQL capacity.
- The full suite passed 973 tests. Production build and type check passed. Browser review covered desktop and 390×844 phone layouts, statement modes, financial-year navigation, lakh display and an actual CSV download. The CSV was checked for twelve monthly rows, INR decimals, signed amounts, recorded/estimated labels, GST note and assumptions. The phone navigation and balance-card contrast were corrected after visual review. The table scrolls inside its region without widening the phone page; the temporary viewport was reset.

## Limits kept visible

The statement is a cash-management report. It does not calculate profit, tax liabilities, seasonal demand or unentered fees. Future financial years beyond the current planning period show their opening/closing balances as unconfirmed, rather than skipping intervening plans and guessing an opening. GST declaration describes the entered amounts; it does not change entries or verify invoices. Category-level detail remains available in ledger history/export; the monthly statement breakdown groups customer/other receipts, founders, loans, payments and fees.

The existing production gates remain: real account/person mappings, school-payment synchronization, private two-domain HTTPS staging, reviewed cutover and managed Cloud SQL recovery. No production data, access or DNS was changed.
