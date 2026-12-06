# Benchmark: DOAS, Diploma in Accounting Software (doas, ADV26-006)

- Date: 2026-10-14
- Method: read the ADIVAS plan (content/curriculum-2026/doas.json, briefs/doas.json, STYLE.md, and das.json for the sibling comparison), then opened public pages with a text-only fetcher (WebFetch) and ran web searches. Two NQR qualification PDFs were saved by the fetcher and read as text locally. No browser was used.
- Limits: a text-only fetcher cannot run scripts. NIELIT pages failed with a certificate error (TLS), so NIELIT course hours come from search summaries only. Facts marked "(search snippet)" were not read on an opened page and must be re-checked. All wording is paraphrased; no fees are included. The brief title reads "Office Automation & Accounting Software"; the task names the published programme DOAS, Diploma in Accounting Software, Foundation, 240 hours over 24 weeks.

## 1. ADIVAS programme as planned

240 hours, 24 weeks, 10 hours a week (4 theory, 6 lab), Foundation. Six modules: M1 computer, safe habits, Word, Excel basics (33.6 h); M2 accounting principles and TallyPrime setup (43.2 h); M3 vouchers, banking, inventory (43.2 h); M4 GST, TDS/TCS concepts and source documents (43.2 h); M5 reconciliation, reporting, controls (38.4 h); M6 integrated month-end workflow and capstone (38.4 h). Weights: labs 25%, knowledge checks 20%, assignments 25%, capstone 30%. Starts from no computer or accounting background, finishes with one guided fictional month for Meenakshi Stores.

Distinction from DAS (192 h, 24 weeks, 8 h a week; read from das.json): DAS assumes computer fluency, starts bookkeeping in week 1 and spends its time on deeper Tally work (stock, GST returns, payables and receivables control, a two-month case). DOAS spends weeks 1 to 8 on computer and Office basics, safe habits, spreadsheets and first company setup, teaches bookkeeping by hand before software, and runs one guided month. The two should be sold on that difference.

## 2. Reference programmes (only what each page states)

| # | Provider and programme | URL opened | Duration | Hours per week | Total hours | Level | Main topics | Assessment / project |
|---|---|---|---|---|---|---|---|---|
| R1 | NIELIT (via NCVET NQR file): Certified Computer Application Accounting and Publishing Assistant, qualification file approved 25 Aug 2022 | https://nqr.gov.in/qualification/file/QFile-%20Certified%20Computer%20Application%20Accounting%20and%20Publishing%20Assistant.pdf | not stated | not stated | 360 notional (theory 120, practical 180, project/OJT 30, employability 30); components 60 computer fundamentals and office automation, 60 financial accounting concepts, 90 account books using accounting packages, 90 desktop publishing | NSQF level 3; entry Class 10 pass or Class 8 plus conditions | Office automation, accounting concepts, accounting package (Tally ERP 9 named in its tool list), desktop publishing | Written MCQ, practical and viva, each outcome passed separately |
| R2 | HARTRON (Haryana) via NQR: Course in Digital Accounting, NSQC approved 18 Feb 2025 | https://www.nqr.gov.in/qualification/file/Course%20in%20Digital%20Accounting | not stated | not stated | 480 (theory 160, practical 260, employability 30, OJT 30); modules: IT foundation and digital tools 90, introduction to accounting with Tally 90, forms of organisation and statement analysis 90, Indian financial system 60, taxation (income tax and GST) 90 | NSQF level 4; entry Class 12 pass or pursuing | Email and cloud safety, double entry, debit and credit, journal and ledger, bank reconciliation, depreciation, provisions, financial statements, ratios, Tally vouchers, TDS, TCS, payroll, GST in Tally | Online assessment; 300 marks; project and viva 20% of weight |
| R3 | Punjabi State Open University: Certificate in Computer Aided Accounting | https://psou.ac.in/courses/certificate-in-computer-aided-accounting | minimum 6 months, maximum 1 year | not stated | not stated (credits: 6 + 6 + 6 + 2) | Certificate; entry Class 12 pass | Basics of computerised accounting, applications of Tally in accounting, digitalised final accounts, a seminar on contemporary issues | 30% internal assignments, 70% end-semester exam, minimum marks per part |
| R4 | Coursera / Intuit: Bookkeeping Professional Certificate | https://www.coursera.org/professional-certificates/intuit-bookkeeping | 4 weeks at 10 h a week on the header; the FAQ says about 4 months at under 4 h a week (the page contradicts itself) | 10 on header | about 40 if the header is used (my arithmetic) | Beginner, no prior experience | Bookkeeping basics, double entry, accounting cycle, financial statements, inventory, depreciation, payroll basics, bank reconciliation, QuickBooks Online intro | Applied learning project reconciling and balancing books for different businesses; course tests |
| R5 | South Regional College (Northern Ireland): Level 2 Certificate in Computerised Bookkeeping | https://www.src.ac.uk/courses/computerised-bookkeeping-level-2-certificate-3 | 15 weeks | 2.5 | about 38 (15 x 2.5, my arithmetic) | Level 2; needs the Level 1 award first | Accounting basics and terms, source documents, VAT, setting up a system, cash sales, customer and supplier transactions, bank reconciliation, petty cash, journals, accruals, prepayments, depreciation, bad debts, trial balance, year end | Online knowledge test plus a scenario exam printing results from the accounting package |
| R6 | South Regional College: Level 3 Computerised Bookkeeping and Accounting | https://www.src.ac.uk/courses/computerised-bookkeeping-and-accounting-level-3-certificate | 1 year | 2.5 (one campus) or 5 (the other) | about 130 to 260 over 52 weeks if every week counted (my arithmetic, rough) | Level 3; needs Level 2 or employer letter | Concepts and standards, VAT, stock valuation, fixed assets, accruals, bad debts, suspense accounts, financial statements, partnerships, budgeting | Online open-book test and a paper exam on a scenario |
| R7 | Tally Education (Tally Solutions): programme listing | https://www.tallyeducation.com/ | not stated | not stated | not stated | no formal levels defined on the page | Named courses: TallyPrime Basics, Principles of Tally Bookkeeping, TallyPrime with GST Fundamentals, TallyEssential, TallyProfessional, GST using TallyPrime, TDS using Tally, payroll, a certification test with simulation | not stated on this page |

Opened but low use: https://tallysolutions.com/tally/what-training-and-certifications-does-tallyeducation/ describes three tiers (foundation in accounting with GST fundamentals, invoicing and inventory; professional roles with tax, payroll, multi-location inventory; day-to-day bookkeeping) and says quizzes are used, with no names, hours or exam details. https://help.tallysolutions.com/tallyprime/ opened as the TallyPrime 5.0 release notes (17 Sep 2024): connected GST return upload and download, GSTIN validation, ITC risk tracking, automated TDS on goods purchase, edit log reductions. It shows how often menus and tax features change. I treat the release number as unconfirmed for 2026 and do not use it in the overlay.

Not usable: NIELIT Delhi, Lucknow, Gorakhpur and Patna Tally PDFs (certificate error). Search summaries only, not read by me: NIELIT Delhi "Tally Prime" 80 hours with GST and Class 12 entry; NIELIT Financial Accounting using Tally 80 hours (45 theory, 35 practical); Careers360 listing 100 hours over 3 months; another listing 60 hours. These conflict, so they are not relied on.

## 3. Standards and market

Standards
- NCVET National Qualification Register (https://www.nqr.gov.in/): opened; it is the register and lists sector categories, not a course. The two qualification files above (R1, R2) are the applicable job-role standards I could read. Both are short-term qualifications at NSQF level 3 and 4 that fold computer fundamentals, accounting concepts and an accounting package into one route, matching the DOAS shape. Hours (360 and 480) are notional learning hours including employability and on-the-job components. R1 is a 360-hour NIELIT file with a planned review date of 25 Aug 2025, so it may be superseded.
- I did not find or open a BFSI Sector Skill Council "Accounts Assistant" qualification pack file. A search summary says BFSI SSC ran an Accounts Assistant third-party assessment at Delhi University on 19 Aug 2025 (search snippet only).
- GST portal (https://www.gst.gov.in/): opened. Its home page lists help topics (register, refunds, returns, offline tool, appeals). It showed no training section in the content fetched. A 2017 FAQ in a search summary mentions computer-based training materials; not confirmed.

Market (dated)
- India Skills Report 2026 (reported by Careers360, 11 Nov 2025, https://news.careers360.com/india-skills-report-2026-employability-56-35-pc-ai-tools-digital-gig-economy-workforce-global-talent-hub/amp): opened. Employability 56.35%, up from 54.81%; BFSI named as a leading hiring sector; AI, data analytics, cloud and cybersecurity named as in-demand skills; more than 90% of employees reported to have started using generative AI tools. Nothing specific on accounting skills.
- World Economic Forum Future of Jobs 2025 (published January 2025): the WEF page returned HTTP 403. Secondary news coverage in search results (not opened by me) says bookkeeping, accounting and payroll clerks and data-entry clerks are among the fastest-declining roles by 2030 because of automation. No figure is quoted here.
- Read-across: routine data entry is the part most exposed to automation, so a foundation course should teach why entries are right (double entry, checks, reconciliation, controls) and how to verify software or AI output, not just key-in speed.

## 4. Comparison

| Dimension | ADIVAS DOAS | References |
|---|---|---|
| Total hours | 240 | R1 360 notional (includes 90 of desktop publishing and 60 of project/employability); R2 480 notional; R4 about 40; R5 about 38; the Tally-only certificates in search snippets are 80 to 150 (unconfirmed). DOAS sits between a Tally-only course and the national office-plus-accounting files, which fits its scope (no desktop publishing, no income tax). |
| Calendar | 24 weeks | R3 six months; R5 15 weeks; R6 one year; R4 four weeks to four months. |
| Hours per week | 10 | R4 header 10; R5 2.5; R6 2.5 to 5. |
| Topics | Office basics, double entry, Tally masters and vouchers, stock, GST/TDS/TCS concepts, reconciliations, controls, month-end | Same core in R1 to R5. R2 also has ratio analysis, depreciation and provisions, forms of organisation, financial system, income tax; R1 has desktop publishing; R5 and R6 have accruals, bad debts, suspense accounts, year end. |
| Assessment / project | 25% labs, 20% checks, 25% assignments, 30% capstone; viva and demo | R1 MCQ, practical, viva; R2 online test with project and viva at 20%; R3 30% internal and 70% exam; R5 and R6 knowledge test plus scenario exam. DOAS leans more on practical evidence, which suits a foundation route. |

Covered by ADIVAS and not by these references: phishing and multi-factor habits, hands-on privacy of GSTIN and PAN data, a structured month-end closing order, an AI assistant used only on fictional data with checking, a trainer-inspected handover note.

Covered by references and missing from ADIVAS before this revision: computer fluency check (R2 IT foundation), a diagnostic for arithmetic, hand-kept ledgers before software (R2, R4), rectifying entries and suspense accounts (R5, R6), basic ratio analysis (R2), accessibility. Added in the overlay.

Still not covered (deliberately): payroll (R2, R7; belongs to DAS or a later course), income tax filing (R2), desktop publishing (R1), partnership accounts and budgeting (R6), full stock-batch work (DAS), GST returns filing and portal practice (DAS and the GST course).

Outdated or at risk: any named Tally release or Tally ERP 9 (R1 tool list); GST rates, thresholds and due dates; the exact portal screens. The overlay keeps all of these as "the current official guidance".

## 5. Recommendation

- Hours: keep 240. It is below the 360 and 480 notional hours of the national files, which include publishing, income tax and on-the-job blocks that DOAS does not claim, and well above the 40-hour bookkeeping certificates, which assume a computer user. A learner who starts from Office basics needs the extra time.
- Calendar: 24 weeks at 10 hours is reasonable for school learners after Class 10 or 12 in a half-day or evening slot, and for college learners alongside study. Working learners will find 10 hours a week heavy but possible; offer the weekend track.
- Pace options (my arithmetic, 240 hours): standard 10 h a week = 24 weeks; intensive 20 h a week = 12 weeks (full-time only; suits college holidays); about 15 h a week = 16 weeks; weekend with two 5-hour sessions = 24 weeks, or two 6-hour sessions = 20 weeks.
- Add inside existing hours (done in the overlay): computer fluency check, accessible documents, arithmetic diagnostic, hand-kept T-accounts, rectifying entries, basic ratios, guided day-by-day month framing.
- Move or drop: nothing dropped. If time is tight, trim repeated practice in weeks 10 to 12 voucher drills first. Consider moving the first Tally company setup one week earlier only if learners finish M1 quickly.
- Do not add: payroll, GST return filing and income tax; they belong to DAS or the GST course and would reduce the difference between the programmes.
- Confidence: medium. Reasons: two readable national files and four other pages; official Tally and NIELIT hours not readable; references differ in scope, level and hours basis.
- DAS distinction: after this revision DOAS is the only one that starts at computer basics, teaches bookkeeping by hand first and uses a trainer-guided single month, while DAS goes deeper into Tally features on a larger two-month case. Keep both outcome statements and the DAS prerequisite (computer fluency) clearly different on the website.

## 6. Unverified

- NIELIT Tally course hours (60, 80, 100) and syllabi: search snippets and a certificate error.
- Current status or successor of the NIELIT 360-hour qualification (planned review date 25 Aug 2025 on the file).
- Whether BFSI SSC has a current Accounts Assistant pack, its code, level and hours.
- Tally certification names, levels, exam format and hours (marketing pages disagree).
- WEF Future of Jobs 2025 figures for clerical roles (page returned 403; coverage not opened).
- The current TallyPrime release number and menu names; GST portal training resources.
- Hours per week for R1, R2 and R3, and any Tamil Nadu employer demand data for accounts assistants; none found.
