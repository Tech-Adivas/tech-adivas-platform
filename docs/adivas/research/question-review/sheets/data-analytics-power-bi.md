# Question review sheet: data-analytics-power-bi

12 weeks. Mark each question: KEEP / FIX (say what) / REPLACE / COURSE-ONLY (add "scope": "course" in the JSON).

## Weekly plan

- **Week 1: Analytics fundamentals and Excel introduction**: Data, information and business insight | Structured, semi-structured and unstructured data | Transactional and analytical data | Descriptive, diagnostic, predictive and prescriptive analytics | Business intelligence and the analytics lifecycle | Ethics and confidentiality in analytics
- **Week 2: Excel formulas, cleaning and PivotTables**: Duplicates and missing values | Conditional formatting
- **Week 3: Excel dashboard and SQL fundamentals**: PivotTables and PivotCharts | Business reporting and dashboard design principles | Relational databases, PostgreSQL, keys and relationships
- **Week 4: SQL joins, aggregations and business queries**: INNER JOIN and LEFT JOIN | Subqueries and common table expressions | Introductory window functions | Business reporting queries and query verification
- **Week 5: Power BI Desktop and Power Query**: The Power BI ecosystem and Power BI Desktop | Import, DirectQuery and DirectLake: choosing a storage mode | Power Query Editor, data profiling and Applied Steps
- **Week 6: Advanced Power Query and data modelling**: Query parameters and an introduction to Power Query M | Query folding and data refresh fundamentals | Fact tables, dimension tables and the star schema
- **Week 7: Star schema and DAX fundamentals**: Keys, relationships, cardinality and filter direction | Active and inactive relationships; hierarchies
- **Week 8: DAX evaluation context and time intelligence**: Row context and filter context | CALCULATE, FILTER, ALL and REMOVEFILTERS | Context transition fundamentals | Time intelligence: year-to-date, previous period, month-over-month, year-over-year
- **Week 9: Advanced DAX and interactive visualisation**: Choosing visuals: KPI cards, bar, column, line and area charts | Tables, matrices, scatter plots, waterfall charts and maps
- **Week 10: Dashboards, data storytelling and Power BI Service**: Accessibility and mobile layouts | Data storytelling and executive reporting | Power BI Service: publishing, workspaces, reports and dashboards | Apps, sharing and licensing considerations | Scheduled refresh, gateways and refresh troubleshooting
- **Week 11: Security, performance and AI-assisted analytics**: Row-level security, workspace roles and data access | AI in business analytics: uses, limits, hallucinations and confidentiality | Portfolio project brief, datasets and rubric
- **Week 12: Portfolio project and certification assessment**: Portfolio project design: requirements, KPI plan and model sketch | Documentation, recommendations and viva preparation

## Automatic warnings

- school: only 0 questions (aim for at least 8)
- college: only 6 questions (aim for at least 8)
- professional: only 6 questions (aim for at least 8)

## Questions

| Id | Level | Week | Course-only | Skill | Question | Correct answer | Your verdict |
|---|---|---|---|---|---|---|---|
| da-p01 | college | 1 |  | First step of the analytics lifecycle | Tamarind Lane Retail wants to know why Madurai sales fell. According to the analytics lifecycle, what should the analyst do first? | Write down the business question and what decision it will support | |
| da-p03 | college | 3 |  | Read a GROUP BY result | What total does the query show for the Madurai row? | ₹650 | |
| da-p05 | college | 5 |  | Recognise Power Query clean-up steps | Select all that apply: which of these are typical data-cleaning steps done in Power Query before the data reaches the report? | Remove duplicate rows / Change a text column to the Date type / Trim trailing spaces from product names | |
| da-p07 | college | 7 |  | Choose Import or DirectQuery | Tamarind Lane's analyst has a few CSV files, a few MB in total, refreshed once a month, and wants the fastest report on a laptop. Which storage mode fits best? | Import, because the data is small and a monthly refresh is enough | |
| da-p09 | college | 9 |  | Compute year-over-year growth | December sales were ₹1,20,000 this year and ₹1,00,000 in the same month last year. What is the year-over-year growth? | 20% | |
| da-p11 | college | 11 |  | Test row-level security locally | A branch manager should see only Madurai data. Put the steps for setting up and checking row-level security in order. | Create a role with a filter such as Branches[City] = "Madurai" > Use View as in Power BI Desktop and pick that role > Confirm that every vis | |
| da-p02 | professional | 2 |  | Safe order for cleaning a sales sheet | An MIS executive receives a messy sales sheet from a branch. Put the cleaning steps in a sensible, safe order. | Save a copy of the original file untouched > Trim spaces and fix spelling variants in branch names > Convert text dates to real dates > Remo | |
| da-p04 | professional | 4 |  | Match SQL clauses to their job | Match each SQL clause with what it does. | WHERE = Filters individual rows before grouping; GROUP BY = Collects rows into groups for aggregation; HAVING = Filters groups after aggrega | |
| da-p06 | professional | 6 |  | How filters flow in a star schema | A report page has a slicer on Branches[City] set to Madurai, and a card showing Total Sales. Why does the card show only Madurai sales? | The filter travels from the Branches table along the relationship to the Sales fact table | |
| da-p08 | professional | 8 |  | Evaluate a SUMX discount measure | A tiny Sales table has two lines. What does Total Sales return? | ₹430 | |
| da-p10 | professional | 10 |  | Match visuals to questions they answer | Match each Power BI visual with the business question it answers best. | Card = What is this month's single Total Sales figure?; Line chart = How have monthly sales moved over two years?; Bar chart = Which branch  | |
| da-p12 | professional | 12 |  | Verify AI-drafted analysis safely | For the portfolio project, an analyst asks a public AI tool to draft a DAX measure and gets a result. What is the safest next step? | Test the measure on a small table whose answer you calculated by hand, using no confidential data | |
