# Authoring brief: Data Analytics & Power BI (ADV-DA-201)

You are writing source files for the ADIVAS School LMS course **Data Analytics & Power BI: From Raw Data to Business Decisions** (12 weeks, 90 guided hours, 9 modules, 98 lessons). Read this whole file first. The working directory is `~/dev/adivas-lms`. **Only write the files you were assigned.** Do not edit any other file, do not run git, do not run `pnpm`, do not start servers.

## Who learns this
College students, graduates, job seekers, commerce / BBA / MBA / BCA students, MIS executives and working professionals in Tamil Nadu. They can use a computer and have basic Excel familiarity. Write plainly: short sentences, define every term the first time, one idea per paragraph. Indian context where natural (₹, Indian digit grouping, GST, Pongal/Diwali sales peaks, Madurai/Chennai/Coimbatore). No hype, no filler, no motivational padding.

## Hard rules (a check will fail the file, or a reviewer will reject it)
1. **Everything is original.** Do not copy another institution's syllabus, a vendor's training text or exam questions. Do not reproduce Microsoft PL-300 or any other certification questions.
2. **No false claims.** ADIVAS issues its own *ADIVAS Certificate in Applied Data Analytics & Business Intelligence*. Never say or imply it is a Microsoft certificate. PL-300 may only be mentioned as a *separate external* certification a learner may choose to prepare for later. Never promise jobs, placement or salary. No "guaranteed", "accredited", "approved by" claims. No invented statistics, reviews or testimonials.
3. **No made-up numbers about the case company.** Every figure about Tamarind Lane Retail (totals, counts, percentages, top products, query results) must come from a **token** (see below), never typed by hand. You may use small invented numbers only inside a *self-contained* teaching example whose arithmetic you check carefully (for example "three orders of ₹200, ₹350 and ₹450").
4. **No made-up resources.** Do not invent URLs, videos, books, file names or software features. Refer only to the dataset packs listed below. If you are not certain a Power BI / Excel feature exists or how a menu is named, describe it in general terms ("the Transform tab in Power Query Editor") or leave it out. Do not give version numbers. Say "check Microsoft's current documentation" instead of quoting prices or licence limits you cannot verify.
5. **Licensing honesty.** Power BI Desktop is free but **runs on Windows only** (say so where relevant; Mac learners use the institute's Windows lab PCs or a Windows machine). Publishing to the Power BI Service and sharing normally need a work or school account and, for sharing, a paid licence or capacity. Core learning must never require buying anything: always give a local or free alternative (for example testing row-level security with "View as" inside Power BI Desktop; reading the published-report walkthrough that the trainer demonstrates).
6. **AI honesty.** AI tools make mistakes. Where AI is mentioned, stress verification and confidentiality (never paste real customer or company data into a public AI tool). Do not name specific AI products' paid features as facts.
7. Content for learners must not reveal graded answers. Self-check answers and worked solutions for *lesson practice* are fine. Lab text states what to produce and how to verify it; it does not hand over finished deliverables.

## The case company and the data (all fictional, synthetic)
**Tamarind Lane Retail (fictional)**: 5 branches in Tamil Nadu (Chennai, Coimbatore, Madurai, Tiruchirappalli, Salem), 250 products in 6 categories (Grocery, Home & Kitchen, Electronics, Apparel, Stationery, Personal Care), 600 customers (segments Retail, Wholesale, Corporate), 5,000 sales lines across 2024-01-01 to 2025-12-31, 150 returns, a 731-day calendar. Own-brand product names look like `TL Select Basmati Rice 5 kg`.

**PostgreSQL schema** (the SQL module uses exactly this; table and column names are lower_snake_case):
```
branches  (branch_id PK, branch_name, city, region, opened_on)
products  (product_id PK, product_name, category, subcategory, brand, unit_price integer, unit_cost integer)
customers (customer_id PK, customer_name, city, segment, joined_on)
calendar  (date PK, year, quarter, month_number, month_name, month_short, year_month 'YYYY-MM', iso_week, day_of_week 1=Mon..7=Sun, day_name, is_weekend 'Yes'/'No', financial_year 'FY2024-25')
sales     (sale_id PK, order_id, order_date FK calendar, branch_id FK, customer_id FK, product_id FK, quantity, unit_price integer (price charged), discount_pct integer 0-100, payment_method)
returns   (return_id PK, sale_id FK, return_date, quantity_returned, reason, refund_amount numeric)
```
`sales` has **no amount column**. Line sales amount = `quantity * unit_price * (100 - discount_pct) / 100.0` (rupees). Line cost = `quantity * products.unit_cost`. One order (`order_id`) has 1 to 3 lines. Orders = distinct `order_id`.

**Power BI / DAX model** (Module 5 onwards): tables are named in the Power BI style `Sales`, `Products`, `Customers`, `Branches`, `Returns`, `Calendar` with the **same column names** as the CSV headers written in Title Case in the report (`Sales[Quantity]`, `Sales[Unit Price]`, `Sales[Discount Pct]`, `Products[Unit Cost]`, `Calendar[Date]`, `Calendar[Year]`, `Calendar[Month Short]`, …). Use this naming consistently. Star schema: `Sales` is the fact table; `Products`, `Customers`, `Branches`, `Calendar` are dimensions; `Returns` relates to `Sales` by `Sale ID` (one sale to many returns is possible in general, here at most one) and is filtered through `Sales`. `Calendar[Date]` is marked as the date table. Measures use these names exactly: `Total Sales`, `Total Cost`, `Gross Profit`, `Profit Margin %`, `Total Orders`, `Average Order Value`, `Distinct Customers`, `Units Sold`, `Total Refunds`, `Net Sales`, `Sales YTD`, `Sales PY`, `Sales YoY %`, `Sales MoM %`, `Sales Rolling 3M`, `Branch Sales Share %`. Core definitions:
```
Total Sales = SUMX ( Sales, Sales[Quantity] * Sales[Unit Price] * ( 1 - Sales[Discount Pct] / 100 ) )
Total Cost  = SUMX ( Sales, Sales[Quantity] * RELATED ( Products[Unit Cost] ) )
Gross Profit = [Total Sales] - [Total Cost]
Profit Margin % = DIVIDE ( [Gross Profit], [Total Sales] )
Total Orders = DISTINCTCOUNT ( Sales[Order ID] )
Average Order Value = DIVIDE ( [Total Sales], [Total Orders] )
```
Do not contradict these definitions. DAX you write must be correct, idiomatic and use `DIVIDE`, variables and measure references. Format DAX with one clause per line, spaces inside parentheses (`SUM ( Sales[Quantity] )`), as the examples above.

## Facts and tokens (how numbers are made correct by construction)
All case-company numbers live in `content/datasets/data-analytics-power-bi/facts.json` (open it and read it). Write a **token** wherever you need one; the build replaces it with the computed value, and the validator fails if a token cannot be resolved.

| Token | Gives | Example → result |
|---|---|---|
| `{{inr:path}}` | rupees, 2 decimals, Indian grouping | `{{inr:all.sales}}` → ₹90,39,981.35 |
| `{{inr0:path}}` | rupees to the nearest rupee | `{{inr0:y2025.sales}}` |
| `{{n:path}}` | whole number, Indian grouping | `{{n:all.orders}}` → 2,967 |
| `{{pct:path}}` | percentage with 2 decimals | `{{pct:all.margin_pct}}` → 22.42% |
| `{{raw:path}}` | the value as stored | `{{raw:month.2025-11.orders}}` |
| `{{sql:key}}`, `{{sqlinr:key}}`, `{{sqln:key}}` | first value of the first row of a named SQL query | see below |

Fact paths: `all`, `y2024`, `y2025` each have `sales, cost, profit, margin_pct, orders, lines, units, customers, aov`; `branch.<Name>`, `branch2025.<Name>` (names: Chennai, Coimbatore, Madurai, Tiruchirappalli, Salem); `category.<Name>`, `category2025.<Name>` (`Home & Kitchen`, `Personal Care` contain spaces; write them as-is: `{{inr:category.Home & Kitchen.sales}}`); `month.<YYYY-MM>` (24 months, same keys); `yoy_sales_pct`; `top_products.0..4` (`name`, `sales`, `category`); `returns.count|refunds|net_sales|electronics_apparel_share_pct|by_branch.<Name>`; `ytd_2025_nov`; `rolling3_dec_2025`; `mom_dec_vs_nov_2025_pct`; `customers_never_bought`; `rows.sales|products|customers|branches|returns|calendar`; `messy.*` (counts of each deliberate problem in the messy sheet: `duplicate_rows, blank_branch, blank_customer, blank_price, branch_spelling, text_dates, qty_as_text_unit, negative_qty, price_as_currency_text, discount_over_100, trailing_spaces_product, rows_before, rows_after_duplicates_added`); `monthly_clean_rows_2025`; `discount_lines_gt0`; `payment.<UPI|Card|Cash|Credit>`. Prefer these over typing numbers.

**Named SQL values.** When a lesson or question needs a figure the facts do not hold, define a query in your own file `content/da/src/sql-keys/<your-file-name>.json` as `{"key_name": "SELECT ... single value ..."}` (PostgreSQL, against the schema above) and cite `{{sql:key_name}}`. Use unique key names prefixed with your module (for example `m3_chennai_2025_orders`). The query runs on the real generated database, so the figure is guaranteed to match what learners get. For wrong-answer options that stem from a typical mistake (for example the result of joining the wrong way), define a second key for that wrong query.

## Lesson file format (`content/da/src/lessons/<Module>.json`)
A JSON array with **one object per planned lesson, in plan order** (run `node scripts/da/plan.mjs --list` for the exact ids, kinds, minutes, weeks and titles; use the plan's title as the lesson's topic; the build keeps the plan's title). Fields (all required unless marked optional):
```json
{
  "id": "M3-L04",
  "description": "40-320 chars: what the learner will be able to do after this lesson.",
  "objectives": ["3-5 items, each starting with a verb: 'Write a GROUP BY query that ...'"],
  "explain": "900-7000 chars for lessons of 60+ minutes (600+ for shorter): the concept explained properly, in paragraphs separated by a blank line (\\n\\n). Define terms, say WHY, then HOW. Use the Tamarind Lane case.",
  "topics": [{"title": "Sub-topic title", "points": ["2-6 concrete bullet points of 10-400 chars"]}],
  "realWorld": "120-1500 chars: a realistic business situation at Tamarind Lane Retail where this skill is needed, with real (tokenised) figures.",
  "steps": ["3-12 numbered steps, each a concrete action the learner takes, 10-500 chars"],
  "examples": [{"lang": "sql|dax|m|excel|text", "title": "...", "code": "the code or formula or table", "note": "optional 5-500 chars", "expected": "the expected result"}],
  "worked": {"problem": "a small problem", "solution": "full worked solution with reasoning"},
  "mistakes": ["2-5 common mistakes, each saying what goes wrong and why"],
  "troubleshooting": [{"problem": "what the learner sees", "fix": "what to do"}],
  "practice": ["2-4 practice exercises the learner can do alone"],
  "takeaways": ["3-5 short key points"],
  "selfCheck": [{"q": "question", "a": "answer with a one-line reason"}],
  "completion": "40-400 chars: the observable thing the learner must have done to mark this lesson complete",
  "datasets": ["DS-01"],
  "diagram": {"optional": "see Diagram format"}
}
```
- `examples`: 1-4 per lesson. **SQL examples must set `"expected": "@run"`**: the build runs your query on the real retail database and writes the true result. Single `SELECT`/`WITH` query only (no `;` followed by more SQL). For DAX / Excel / M examples, write `expected` yourself using tokens, e.g. `"expected": "{{inr:all.sales}}"` or a short description of what appears ("A table with 5 rows, Chennai first at {{inr:branch.Chennai.sales}}"). Practical lessons (`kind P`) with a DAX/Excel/M example **must** have `expected`. `lang: "text"` is for tables, checklists, formulas on paper, diagrams in text, KPI definitions, etc.
- Show code exactly as it should be typed. For Excel use formulas as typed in a cell (`=SUMIFS(Sales[Amount],Sales[Branch],"Madurai")`); Excel table and column names must match the workbook: the file `retail_workbook.xlsx` has Tables `Sales`, `Products`, `Customers`, `Branches`, `Returns` whose columns have the same names as the CSV headers (`sale_id`, `order_date`, `quantity`, ...). Remember the Excel Sales table has **no amount column** until the learner adds a calculated column.
- Theory lessons (`kind T`) still need worked examples and exercises, but their `steps` are "how to think it through" steps. Practical lessons (`kind P`) have hands-on steps.
- `datasets` (optional) lists the packs the lesson uses.
- Each lesson's text must be self-sufficient and different: do not copy-paste paragraphs between lessons. Cross-refer ("in Lesson M3-L04 you used...") only when the earlier lesson comes earlier in the plan.
- Use the plain-English definitions first, jargon second. Explain formulas line by line. Give the *expected result* learners can compare with.
- Length: aim for the lower-middle of each range, not the maximum. Quality and correctness over volume.

## Diagram format (optional on lessons; bilingual English + Tamil)
`{"kind":"flow|layers|cycle|hub|compare|table", ... , "alt":{"en":"","ta":""}, "caption":{"en":"","ta":""}}`. Labels are `{"en":"...","ta":"..."}`. `flow`/`cycle`: `nodes` 3-8 / 3-6. `layers`: 2-7. `hub`: `center` + 3-8 `nodes`. `compare`: `left`/`right` each `{title, items[2-6]}`. `table`: `head` (2-6 strings) and `rows` (2-10 rows, same width, plain strings). Include a diagram only where it explains something (a star schema, a lifecycle, a filter flow). Tamil must be natural; technical terms (DAX, SUM, Power BI, SQL) stay in English script.

## Question file format (`content/da/src/questions/<Module>.json`)
A JSON array with **exactly** the number of questions you were assigned. One object each (the build assigns ids and weeks):
```json
{
  "lessonRef": "M3-L04",
  "style": "concept|scenario|data_interpretation|calculation|sql_analysis|dax_troubleshooting|pq_troubleshooting|dashboard_evaluation|excel_formula|ordering|matching",
  "tier": "college|professional",
  "type": "mcq|multi|sequence|match",
  "skill": "<= 60 chars, the specific skill tested",
  "difficulty": 1,
  "marks": 1,
  "answer": 2,
  "caseGroup": "optional: same string on questions that share one case so the engine never serves two of them in one paper",
  "en": {"q": "<=600 chars", "scenario": "optional, <=800 chars, may include a small table or code with \\n line breaks", "options": ["3-5 options"], "explain": "<=1200 chars: why the right answer is right AND why the tempting wrong ones are wrong", "hint": "optional <=300 chars, must not give the answer away"},
  "ta": { "same structure in natural Tamil" }
}
```
- `type` rules: `mcq` → `answer` is the option index (0-based); `multi` → `answer` is an array of indexes (2+ correct, fewer than all; say "Select all that apply" in `q`); `sequence` → `en.items`/`ta.items` (3-6) listed **in the correct order**, no `options`, no `answer`; `match` → `en.pairs`/`ta.pairs` (3-5 `{l,r}`), each pair correctly matched, right-hand items unique, no `options`, no `answer`.
- **Vary the correct option's position.** Do not make the right answer mostly C, and do not make it the longest option. Every wrong option must be plausible (a real misconception or a typical mistake), never silly. No "all of the above" / "none of the above". No negative stems ("Which is NOT ...") unless the question is clearly worded.
- `difficulty` 1 = recall/recognise, 2 = apply, 3 = analyse / troubleshoot / multi-step. Use 1-mark questions for difficulty 1-2, 2 marks for difficulty 3. Mix roughly 30% / 45% / 25%.
- Use realistic business scenarios at Tamarind Lane Retail or other fictional shops/companies (never real companies). Include **dataset-based questions**: ask for a figure and put the right figure in as a token, e.g. option text `{{inr:branch.Chennai.sales}}`; make distractors from other facts or from the typical-mistake queries (`{{sqlinr:...}}`). That makes the key correct by construction. Aim for at least 15% of your questions to use tokens.
- Cover the question styles listed in the assignment for your module. Include SQL reading/writing, DAX reading/troubleshooting, Power Query troubleshooting, data interpretation and dashboard evaluation where they fit your module. For code/DAX/SQL put the code in `scenario` (with `\n`) and keep the question itself short.
- Be accurate. A wrong answer key is worse than no question. For DAX, reason carefully about row vs filter context, `CALCULATE` semantics, blank handling, relationships and time intelligence. For SQL, use PostgreSQL semantics. When a question depends on a result, either use a token or a tiny table you can evaluate by hand.
- **Tamil** (`ta`): natural, simple Tamil used in Tamil Nadu, not word-by-word machine translation. Keep technical terms and all code, column names, function names, numbers and currency symbols in English script/as-is (SUMX, GROUP BY, ₹, Power Query). Translate the explanation fully. Same number of options in the same order; same answer index. Tokens stay as-is in both languages.
- No two questions may test the same thing in the same way. The check rejects near-duplicates across the whole bank.

## Lab file format (`content/da/src/labs.json`, one object per lab; see `scripts/da/plan.mjs` for the list of 18 labs plus the capstone)
Fields: `code, title, objective (60-600), difficulty (Beginner|Intermediate|Advanced), prerequisites[], software[{name, note}], datasets[<=3 pack ids], scenario (120-1500, a short business brief for the lab), steps[{title, detail}] (6-16 concrete steps), expectedOutput (80-1800, tokens for every figure), verification[] (4-10 checks a learner can test themselves: a value or a condition), submission{files[], notes}, rubric[{criterion, weight, descriptor}] (3-8, weights sum to 100), competencies[] (3-6 "can do" statements, 12-120 chars each), commonProblems[{problem, fix}] (2+), trainerNote (optional, short)`. The lab's `title`, `module`, `difficulty` come from the plan; repeat them. Estimated time is computed from the lessons.

## Dataset packs you may refer to (do not invent others)
`DS-01` retail CSV tables (zip); `DS-02` retail Excel workbook; `DS-03` messy sales Excel (`sales_messy.xlsx`, 314 rows); `DS-04` messy sales CSV; `DS-05` twelve monthly 2025 CSV exports (zip; quirks: August has three title lines above the header, October spells the header `Order_Date`, December has an extra `remarks` column and a `Total` row); `DS-06` PostgreSQL scripts (`schema.sql`, `load_psql.sql`, `retail_inserts.sql`); `DS-07` AI drafts to verify (a text file).

## Style checks you must pass
Run the validator for your file(s) and fix every reported problem before finishing:
`node scripts/da/validate-src.mjs lessons M3` · `node scripts/da/validate-src.mjs questions M3` · `node scripts/da/validate-src.mjs labs`
(Validation executes your SQL against the real database. If your SQL fails there, it is wrong: fix the SQL.) Finish by replying with a short summary: files written, counts, any decisions a human reviewer should look at. Do not paste file contents in your reply.
