# DA-L18 answer key (TRAINER ONLY - do not give to learners)

Dataset: `ai_drafts_to_verify.txt` (DS-07). All figures are from the generated retail data (all-time = 2024 + 2025). Check against `facts.json` if the data is ever regenerated.

Each of the six drafts has one main planted defect. Accept any correct fix that gives the true figures.

## Draft 1 - DAX Total Sales (wrong aggregation)
- Defect: `Total Sales = SUM ( Sales[Unit Price] )` adds the list price of every line. It ignores quantity and discount.
- Wrong result (all years, no filter): Rs 43,62,331.00. True: Rs 90,39,981.35.
- Knock-on effect: Gross Profit becomes Rs -26,50,807.00 (true Rs 20,26,843.35) and Profit Margin % becomes -60.77% (true 22.42%). A negative margin on a profitable business is the tell. The assistant's note ("fast and works with any slicer") is not evidence of correctness.
- Fix: `Total Sales = SUMX ( Sales, Sales[Quantity] * Sales[Unit Price] * ( 1 - Sales[Discount Pct] / 100 ) )`.

## Draft 2 - DAX Sales YoY % (wrong denominator)
- Defect: the change is divided by `CurrentSales` instead of `PriorSales`. DIVIDE only prevents division by zero; it does not check that the denominator is the right one.
- 2025 year: draft shows 8.45%, true 9.23% (4,719,480.70 against 4,320,500.65).
- Dec 2025 against Dec 2024: draft 1.57%, true 1.59%.
- Blank handling: for 2024 there is no prior year, so `[Sales PY]` is blank. The draft then returns 100.00% (change = current sales, divided by current sales). The correct measure must return blank for 2024.
- Fix: `RETURN DIVIDE ( CurrentSales - PriorSales, PriorSales )` (or `IF ( NOT ISBLANK ( PriorSales ), DIVIDE ( CurrentSales, PriorSales ) - 1 )`; the bare `DIVIDE ( CurrentSales, PriorSales ) - 1` returns -100.00% for 2024, not blank). With a blank PriorSales, DIVIDE returns blank.

## Draft 3 - SQL fan-out (join on a non-unique key)
- Defect: `calendar` is joined on `year_month`, which is not unique in `calendar` (one row per day). Every sale line is repeated once for each day of its month, so each month is over-counted by its number of days.
- Wrong result: December 2025 shows Rs 1,48,82,495.50 from 8,339 joined rows (269 lines x 31 days). True: Rs 4,80,080.50 from 269 lines. Every month is multiplied by 28, 30 or 31.
- Test that catches it: `SELECT SUM(...) FROM sales WHERE order_date >= DATE '2025-12-01' AND order_date < DATE '2026-01-01'`, or compare `COUNT(*)` before and after the join.
- Fix: join on the unique key, `JOIN calendar c ON c.date = s.order_date`, then group by month. (Grouping by `TO_CHAR(order_date,'YYYY-MM')` without the calendar also works.)

## Draft 4 - SQL INNER JOIN drops customers with no sales
- Defect: `INNER JOIN sales` removes every customer with no matching sale, so the people the team wants to call vanish. `COALESCE(..., 0)` can never fire.
- Wrong result: 596 rows. True: 600 rows (the `customers` table). Four customers have never bought: C0054 Deepak Chandran, C0120 Oviya Chandran, C0271 Manoj Shanmugam, C0335 Priya Rathinam. They should appear at the top with total_sales 0.
- Fix: `FROM customers cu LEFT JOIN sales s ON s.customer_id = cu.customer_id`. Any date filter must go in the `ON` clause, not in `WHERE`, or the LEFT JOIN turns back into an inner join.

## Draft 5 - Power Query M (hard-coded path and wrong types)
Main defects (accept any two correctly explained, expect the first two from stronger learners):
1. Hard-coded personal path `C:\Users\Meena\Downloads\...`: breaks on any other PC or on refresh in the Service. Use a folder parameter or the Folder connector (see lab DA-L10).
2. The August file has three lines above the header (title, period, blank). Promoting headers straight away makes the title line the header, so `order_date`, `quantity` and so on are not found. Skip the three lines first (and consider `Columns = 10` in `Csv.Document` if columns are cut short).
3. `order_date` typed as `type number`: ISO dates such as 2025-08-01 cannot be converted and become errors. Use `type date`.
4. `quantity` and `unit_price` typed as `type text`: the Amount step then fails with an error because text cannot be multiplied. Use `Int64.Type`.
- Expected correct result: August 2025 has 220 sale lines and sales of Rs 3,87,465.65 once the skip, the types and the amount are right.

## Draft 6 - business summary (wrong figures)
Correct statements: [a] (2025 sales Rs 47,19,480.70 and 1,542 orders), [c] (Chennai Rs 26,32,053.10 over two years), [e] (Madurai 2025 average order value Rs 3,390.74, the highest of the five branches).

Wrong statements:
- [b] "8.45% higher": true growth is 9.23%. 8.45% is what you get by dividing the change by 2025 sales instead of 2024 sales (same error as Draft 2).
- [d] "Electronics earned the highest gross margin": Electronics has the highest sales (Rs 26,19,334.90 over two years) but the lowest margin, 10.44%. Apparel has the highest margin, 34.23%.
- [f] "December 2025 sales rose 1.06% over November": they fell 1.06% (Rs 4,80,080.50 against Rs 4,85,242.85). October, November and December 2025 are all close to Rs 4.8 lakh, so "rising trend" is also unsupported.
- [g] "sold 5,000 units": 5,000 is the number of sales lines. Units sold are 13,480.
