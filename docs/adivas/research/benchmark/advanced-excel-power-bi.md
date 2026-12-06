# Benchmark: Advanced Excel + Power BI (ADV26-027)

- Date: 2026-10-14
- Programme: `advanced-excel-power-bi`, 96 hours over 8 weeks, 12 hours a week, Intermediate.
- Method: text-only fetcher (WebFetch) and web search; no browser, no JavaScript rendering, no screenshots. Only facts printed on a page are recorded; "not stated" means the page did not say it. Everything is paraphrased. No fees or prices are included. Sums marked "(sum is mine)" are my arithmetic on figures the page printed.
- Limits: the World Economic Forum pages returned 403 or were too large, and one Indian government qualification PDF (NQR) came back as unreadable compressed text. Search-result summaries are labelled "secondhand" and are not used as evidence for any number. Judgements are marked "(judgement)" and are the author's reasoning, not source facts. The institute decides all hours and calendar questions.

## 1. ADIVAS programme as planned (from the repo files)

- Total 96 h over 8 weeks, 12 h a week; about 40% theory and 60% lab per module.
- Module hours: Advanced Excel lookup and cleaning 13.4; Power Query 17.3; Power BI model design and relationships 17.3; DAX and KPI measures 17.3; interactive reports, refresh and sharing 15.4; validated finance and sales dashboard 15.3.
- Topics: tidy data and cleaning, XLOOKUP, SUMIFS, PivotTables and reconciliation, Power Query (merge, append, unpivot, folder combine, refresh), relationships and date table, DAX measures with CALCULATE, VAR, time intelligence, star schema, report design, safe division, refresh and sharing basics, validation, honest charts, handover.
- Assessment: a lab per module with a rubric, timed tasks, 10-question checks, a capstone dashboard with a validation workbook, insight note, handover sheet and a viva; suggested pass mark 70%.
- Scope boundary (institute review): shorter than and distinct from the 90-hour Data Analytics & Power BI programme, which carries SQL, Python and advanced DAX. This programme stays at Excel, Power Query, a clean star model, foundation DAX and report delivery.

## 2. Reference programmes (pages actually opened)

| # | Provider and programme | URL opened | Duration | Hours/week | Total hours | Level | Main topics | Assessment / project |
|---|---|---|---|---|---|---|---|---|
| R1 | Microsoft Learn: instructor-led course PL-300T00, Design and manage analytics solutions using Power BI (page dated 2025-06-27) | https://learn.microsoft.com/en-us/training/courses/pl-300t00 | 3 days | not stated | The course page header says 3 days; its page metadata also holds a "hours to complete" value of 72 that the visible text does not explain | Intermediate | Getting data and preparing it, modelling data, building effective reports, managing and securing Power BI | Not stated on this page; it points to the PL-300 exam (see R7) |
| R2 | Microsoft on Coursera: Microsoft Power BI Data Analyst Professional Certificate | https://www.coursera.org/professional-certificates/microsoft-power-bi-data-analyst | about 5 months (faster possible) | 10 h | Eight courses at 18, 16, 19, 25, 27, 20, 25 and 38 h = 188 h (sum is mine) | Beginner | Excel data preparation, connecting and transforming data, ETL and profiling, star schema, DAX and performance, visuals and dashboards, publishing and security, exam preparation, optional generative AI content | Hands-on project per course, graded assignments, capstone on a multinational business with executive dashboards, mock exam |
| R3 | Macquarie University on Coursera: Excel Skills for Data Analytics and Visualization | https://www.coursera.org/specializations/excel-data-analytics-visualization | 4 weeks (header) | 10 h (header) | Three courses at 15, 18 and 15 h = 48 h (sum is mine; does not match 4 weeks at 10 h) | Intermediate | Cleaning and preparing data, tables, logical and lookup functions; conditional formatting, sparklines, macros, storytelling charts, pivot tables and charts, slicer dashboards; Power Query, Power Pivot and DAX, Power BI reports | Applied learning project: clean data, build visuals and dashboards, create an automated, reproducible workflow |
| R4 | NIIT: Data Analysis and Visualisation in Excel and Power BI (listed on Careers360) | https://www.careers360.com/college/39126/certificate/338221 | not stated | not stated | 38 h classroom plus 36 h online guided practice | not stated | Module 1 Excel analysis (transactions, summarising, exchanging data between sources, decision support); Module 2 Power BI (import, data model, transformation, storytelling, DAX) | Classroom assessments, weekly quizzes, practice hours; no capstone mentioned; graded certificate at 50% or above |
| R5 | Lovely Professional University: Microsoft Excel and Power BI, From Basics to Advanced | https://www.lpu.in/trainingprogrammes/Details/1605/microsoft-excel-and-power-bi-from-basics-to-advanced | 30 h online; one hour an evening, Monday to Saturday (about 5 weeks, my arithmetic) | 6 h (from the schedule) | 30 h | not stated | Filters, formatting, text and logical functions; lookups, protection, what-if tools; AI tools in Excel, pivots, Power Pivot, slicer dashboards, intro to macros; Power BI interface, connections and transforms; DAX and data modelling with Power Query; forecasting, parameters, publishing | Exams and continuous assessment mentioned, format and weighting not stated; certificate needs 75% attendance and 50% in all exams |
| R6 | Microsoft Learn: Office Specialist Excel Expert (Microsoft 365 Apps) certification page (dated 2026-07-31) | https://learn.microsoft.com/en-us/credentials/certifications/mos-excel-expert-m365-apps/ | not stated (50-minute exam) | not stated | Candidate is expected to have about 150 h of instruction and hands-on use | Advanced | Workbook options and settings; managing and formatting data; advanced formulas and macros; advanced charts and tables | Proctored 50-minute exam with interactive parts |

## 3. Skill standard and demand evidence

**Skill standard (opened).** Microsoft's Power BI Data Analyst exam PL-300 is the closest official role framework for the Power BI half. Page: https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/pl-300 (skills measured as of 2026-04-20; page dated 2026-03-20). Role page: https://learn.microsoft.com/en-us/credentials/certifications/data-analyst-associate/ (last updated 2026-04-20, level Intermediate, 100-minute proctored exam).

- Weightings printed: Prepare the data 25 to 30%; Model the data 25 to 30%; Visualize and analyze the data 25 to 30%; Manage and secure Power BI 15 to 20%.
- Prepare: connect to sources, parameters, import versus other storage modes, profile and clean data, resolve errors, data types, group, pivot and unpivot, merge and append, reference versus duplicate queries, build fact and dimension tables, keys.
- Model: cardinality and filter direction, role-playing dimensions, date table, DAX with CALCULATE and time intelligence, quick measures, calculation groups, performance (remove unneeded rows and columns, Performance Analyzer).
- Visualize: visual choice, themes, conditional formatting, bookmarks, tooltips, drillthrough, sync slicers, accessibility, mobile layout, reference lines, outliers, forecasting, and several Copilot-assisted tasks.
- Manage: workspaces, roles, apps, scheduled refresh, gateway, row-level security, sensitivity labels, promoting or certifying content.
- The page says the role needs proficiency in Power Query and DAX, and it is an exam for the vendor credential, which ADIVAS does not promise (institute certificate only).
- The Excel half has a skills framework in R6 (advanced formulas, tables, charts, macros) with an expected 150 h; this is the Expert level, above what a 96-hour combined programme would teach.

**Indian standard (not confirmed).** Search summaries (secondhand) list NIELIT-submitted National Qualification Register entries "Data Analyst Assistant", "Data Analysis Associate" and "Junior Data Analyst". The Data Analysis Associate PDF at https://nqr.gov.in/qualification/file/QF-Data%20Analysis%20Associate.pdf was opened but returned unreadable compressed text, so no level, hours or modules are recorded here.

**Skills demand (no verified figure).** The World Economic Forum Future of Jobs Report 2025 is the obvious reputable source. Its press release, digest, skills chapter and PDF could not be read by this tool (403 or too large). Search summaries repeated numbers, but they are secondhand and none is quoted here. Use of a figure would need a person to open https://www.weforum.org/publications/the-future-of-jobs-report-2025/ and copy the number with its date.

## 4. Comparison

| Item | ADIVAS (planned) | Reference range (opened pages) |
|---|---|---|
| Total hours | 96 | 30 (R5), 38 classroom plus 36 online practice (R4), 48 (R3), 188 (R2); R1 and R6 not comparable (3-day course; 150 h expected for an exam) |
| Duration | 8 weeks | 4 weeks stated (R3); about 5 weeks at 6 h (R5, my arithmetic); about 5 months (R2) |
| Hours a week | 12 | 10 (R2, R3 headers), 6 (R5) |
| Topics | Cleaning, XLOOKUP, SUMIFS, pivots, Power Query, model, DAX foundation, report pages, refresh and sharing, validation | Same core in R2, R3, R4, R5; extras named in references: Power Pivot (R3, R5), macros (R3, R5, R6), what-if tools (R5), AI features (R2, R5, PL-300), profiling (PL-300, R2), performance (PL-300, R2), sensitivity labels and endorsement (PL-300) |
| Assessment | Module labs, timed tasks, checks, capstone with validation and viva | Project per course (R2), applied project (R3), quizzes (R4), exam (R5, R6, PL-300); a validation workbook and viva are not seen in the references |

Position (judgement): 96 hours sits in the middle of the opened references. It is double the short Indian and Macquarie courses and about half of the Microsoft professional certificate, which also prepares for an exam that ADIVAS does not. The 12 h a week is above the 10 h a week stated by both Coursera programmes, and those are self-paced.

**ADIVAS already covers (judgement against PL-300 and R2 to R5):** data cleaning, merge and append, unpivot, parameters, star schema, relationships, date table, CALCULATE, time intelligence, visual choice, drillthrough, bookmarks, accessibility basics, refresh, gateway concept, row-level security by example, validation and honest charts. The validation workbook and handover are strengths the references do not show.

**Missing or shallow (judgement):**
- Data profiling (column quality and distribution) before cleaning: PL-300 and R2.
- Reference versus duplicate queries and Group By in Power Query: PL-300.
- Excel Data Model or Power Pivot as the bridge from PivotTables to Power BI: R3, R5.
- Quick measures and reading generated DAX: PL-300.
- Performance basics: lean model, Performance Analyzer: PL-300, R2.
- Reference lines, outliers and forecast caution: PL-300, R5.
- Sync slicers, conditional formatting, theme and phone layout: PL-300.
- Governance: privacy levels, sensitivity labels, endorsement labels: PL-300.
- AI assistants with verification: ADIVAS has one drafted measure only; PL-300, R2 and R5 all name AI features, so explain-and-check should also cover Power Query steps and a written summary. Availability of built-in assistants depends on licence and tenant settings, which no page here confirmed for ADIVAS.
- Modern Excel functions (FILTER, UNIQUE, SORT) for checks: not named in the opened references, kept as a short helper only where the lab Excel has them (judgement).

**Out of scope on purpose:** macros and VBA (R3, R5, R6), calculation groups and semi-additive measures (PL-300), SQL, Python and advanced DAX. These belong to the longer Data Analytics & Power BI programme or an Excel Expert course.

**Outdated or at risk for 2026 and after (judgement):** the old habit of teaching VLOOKUP-only is already replaced by XLOOKUP; the weeks that teach drag-and-drop pivot reports without a data model are the next at risk; PL-300 now includes several Copilot tasks, so a Power BI course with no assistant policy will look dated. Names, menus and licensing of assistants change often and must be checked again.

## 5. Recommendation

- **Hours:** keep 96 hours. The references support a range of about 30 to about 190 hours, and 96 allows the foundation depth of PL-300 plus an Excel front end without drifting into Expert-level Excel or the longer programme. Do not add content without removing repeated practice; the overlay does that. Lengthen only if the institute wants macros or exam preparation.
- **Calendar:** 8 weeks at 12 hours is workable for college students and full-time learners but dense for working professionals and school students, because no reference states more than 10 h a week. Offer a lighter standard option as well; the institute decides.
- **Pace options (judgement):** standard 8 weeks at 12 h (as published); relaxed 10 weeks at about 9.6 h, or 12 weeks at 8 h; weekend 12 weeks with two 4-hour sessions (Saturday and Sunday) so the 96 h is unchanged; intensive 6 weeks at 16 h. A 4-week format (24 h a week) is not recommended, because R3 shows 4 weeks only at a stated 10 h a week and its own course hours do not match that.
- **Topics:** add profiling, reference versus duplicate queries, an Excel Data Model taster, quick measures, performance basics, sync slicers and conditional formatting, forecast and outlier caution, privacy levels and sensitivity labels, and explain-and-verify AI use. Move the first Power Query clean-up earlier (week 2, already there) and keep relationships in week 4 before DAX. Trim repeated manual-clean practice in week 1 and the second pass of pivot formatting in week 4. Drop nothing the question bank needs.
- **Confidence:** medium. Opened pages give solid hours for Microsoft and Coursera, but the Indian short courses give little assessment detail, no skills-demand figure could be verified, and the best calendar depends on learner mix (school, college, working staff).
- **Review again by:** April 2027, because the PL-300 skills list was changed in April 2026 and AI features are moving quickly.

## 6. Unverified

- Any skills-demand statistic: WEF pages unreadable; search summaries only, none used.
- Indian NQR qualification (Data Analysis Associate): hours, level and modules unreadable.
- R1: whether the 72-hour metadata value is the intended length of the course; the page text says 3 days.
- NIIT total commitment: the page shows 38 h classroom and 36 h online guided practice; it was read through a listing page, not NIIT's own page, and the level is not stated.
- LPU level and the next batch date: not stated for the year; class start is a later date than registration.
- PL-300 exam skills are those as of 2026-04-20; the exam and the training path may change after that date.
- Whether built-in AI assistants (in Excel or Power BI) are licensed or switched on for ADIVAS labs and for learners under 18.
- Employer demand and learner mix in Madurai: not researched.
- Pages tried and not used: weforum.org Future of Jobs pages (403), reports.weforum.org PDF (too large), NQR PDF (unreadable).
