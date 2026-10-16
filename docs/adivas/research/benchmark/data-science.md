# Benchmark: Data Science (ADV26-050)

- Date: 2026-10-14
- Programme under review: `data-science`, published as 312 hours over 24 weeks, 13 hours a week, Advanced.
- Method: the new plan (`content/curriculum-2026/data-science.json`) and brief were read first. Then pages were fetched with a text-only fetcher (WebFetch) and a search tool. No browser was used, so pages that load their content with JavaScript came back empty or partial.
- Limits: reference use only. Facts are paraphrased; no syllabus text, branding or marketing copy is reproduced, and fees are deliberately left out. Only what a page stated is recorded; everything else is "not stated". Several providers' hour totals are my own sums of per-course figures on the page and are marked "summed". Some pages blocked the fetcher (see section 5).
- Caution on comparisons: the MOOC hours are self-paced learner effort estimates. ADIVAS hours are scheduled, trainer-led hours with labs. They are not like-for-like.

## 1. Reference providers (pages actually opened)

| # | Provider and programme | URL opened | Duration | Hours per week | Total hours | Level | Main topics | Assessment / project |
|---|---|---|---|---|---|---|---|---|
| R1 | IBM on Coursera: Data Science Professional Certificate | https://www.coursera.org/professional-certificates/ibm-data-science | 4 months (self-paced; page also says under 6 months) | 10 | not stated; per-course hours sum to 178 (summed) | Beginner | Data science methodology, Python, SQL with Python, data analysis, visualisation, machine learning with Python, a generative AI course, career guide | Six listed projects (finance data with pandas, SQL on census data, housing regression, flight dashboard, loan classification, model comparison), applied capstone; assessment format not stated |
| R2 | IBM on Coursera: Data Analyst Professional Certificate | https://www.coursera.org/professional-certificates/ibm-data-analyst | 4 months (FAQ also says as little as 5 months) | 10 | not stated; per-course hours sum to 180 (summed) | Beginner | Excel, dashboards, Python (pandas, NumPy), SQL, visualisation, APIs and scraping, regression basics, generative AI in analytics (optional) | Seven listed projects plus a final capstone; assessment format not stated |
| R3 | Google on Coursera: Data Analytics Professional Certificate | https://www.coursera.org/professional-certificates/google-data-analytics | 6 months (page also says less than 6 months) | 10 | page says over 180; listed courses sum to about 152 (the page is internally inconsistent) | Beginner | Spreadsheets, SQL, Tableau, presentations, Python (the FAQ contradicts this and mentions R), a short AI job-search course | Applied project, case-study capstone; no model-building focus |
| R4 | University of Michigan on Coursera: Applied Data Science with Python | https://www.coursera.org/specializations/data-science-python | about 3 months | 10 | not stated; per-course hours sum to about 137 (summed) | Intermediate | pandas, distributions, sampling and t-tests, plotting, applied machine learning, text mining, network analysis | Hands-on projects and quizzes/assignments mentioned, no detail |
| R5 | DeepLearning.AI and Stanford on Coursera: Machine Learning Specialization | https://www.coursera.org/specializations/machine-learning-introduction | 2 months | 10 | about 95 (summed from three course figures) | Beginner (needs basic coding and school maths) | Regression, classification, neural networks, trees and ensembles, clustering, anomaly detection, recommenders, reinforcement learning, evaluation practice | Graded programming assignments and an applied project in NumPy and scikit-learn |
| R6 | IIT Madras BS Degree in Data Science and Applications: Diploma level | https://study.iitm.ac.in/ds/academics.html (overview at https://study.iitm.ac.in/ds/) | 1 to 2 years for the diploma level; three 4-month terms a year | 15 hours per course per week | not stated; 27 credits (6 courses plus 2 projects) | Diploma level of a degree programme | Machine learning foundations, techniques and practice, business data management, tools in data science, a choice of business analytics or deep learning and generative AI | Weekly online assignments, two invigilated quizzes (weeks 4 and 8), a 1.5-hour in-person end-term exam; pass at 50/100; projects as separate courses |
| R7 | NPTEL (IIT Madras): Data Science for Engineers | https://nptel.ac.in/courses/106106179 (opened, but content did not load) | 8 weeks, taken from a university equivalence sheet and a search summary, not from NPTEL's own page | not stated | not stated | not stated | Search summaries mention R programming, mathematical foundations (linear algebra in week 2), first-level algorithms, a case-study capstone | Search summary: periodic assignments plus an optional proctored exam; not confirmed on NPTEL's page |

Notes on R7: the NPTEL archive URL for the course returned 404, and one test host failed with a TLS error. Only the course title and instructors loaded on the live page. Treat the 8-week figure as second-hand.

## 2. Standards and market

### Official skill standard (opened)
- Source: National Qualifications Register (India), "Data Scientist", sector IT-ITeS, owner NASSCOM. https://www.nqr.gov.in/qualifications/14625 (opened 2026-10-14; the page shows content last updated 09/10/2026, valid until 07/10/2028, originally approved 19/12/2018).
- Level: NSQF Level 6. Notional hours stated as 630 (theory 164, practical 286, employability skills 60, mandatory on-the-job training 120).
- Five role-specific units plus employability, all mandatory, with hours as stated on the page:
  - Collect and process data and ensure data quality (120 h)
  - Exploratory and inferential analysis (120 h)
  - Research, design and validation of algorithmic models (150 h)
  - Risk analysis and mitigation for algorithmic models (60 h)
  - Define business outcomes and create visualisations (120 h)
  - Employability skills (60 h)
- Entry: the page's entry table is garbled; it appears to allow a UG 4th-year student, or a 3-year UG degree with about 1.5 years of experience. Treat as unclear.
- What this means for ADIVAS: 630 minus 120 on-the-job training leaves 510 hours of classroom/lab delivery, well above 312. ADIVAS does not claim this qualification and should not imply alignment to it. It is a useful ceiling for what a full job-role qualification expects. The unit "risk analysis and mitigation for algorithmic models" (60 h) maps to ADIVAS weeks 5 (fairness, privacy) and the evaluation weeks. The "visualisations and business outcomes" unit (120 h) is larger than ADIVAS's explicit visualisation time (about weeks 8 and 10).
- Related page seen only in search results (not opened): the NQR Junior Data Analyst qualification file. A PDF fetch returned binary and could not be read.

### Curriculum guideline body (partly opened)
- ACM Data Science Task Force: https://dstf.acm.org/ opened. It describes the report "Computing Competencies for Undergraduate Data Science Curricula" and its draft/comment periods (2019 and 2020), but lists no competency areas and gives no final date. The final PDF (dstf_ccdsc2021.pdf) returned 403. Search results state a 2021 release (DOI 10.1145/3453538); that is not verified from the page itself. No competency detail is used in this benchmark.

### Vendor role framework (opened)
- Microsoft Learn study guide, Exam DP-100 (Azure Data Scientist): https://learn.microsoft.com/en-gb/credentials/certifications/resources/study-guides/dp-100 (opened 2026-10-14). The page states the exam was retired on 1 June 2026. Its last skills list (as of 11 April 2025) weights four areas: design and prepare an ML solution 20-25%, explore data and run experiments 20-25%, train and deploy models 25-30%, optimise language models for AI applications 25-30%. It names responsible AI assessment, experiment tracking with MLflow, pipelines, online and batch deployment, prompt engineering, retrieval-augmented generation and fine-tuning. This is a vendor, platform-specific signal, not a neutral standard. It shows that, for one major vendor, language-model work had become as large as classic model training before the exam was retired. ADIVAS teaches no vendor certification and none is implied.

### Skills-demand source
- The World Economic Forum "Future of Jobs Report 2025" was the intended source. Its pages returned 403 and the full PDF exceeded the fetcher's size limit. No figure from it is quoted here. Secondary summaries found in search results (not opened as primary sources, and disagreeing with each other on at least one headline number) say AI, big data and cybersecurity skills are expected to grow fastest. That is a pointer to check, not a finding.
- No other dated demand statistic was verified. None is quoted.

## 3. Comparison

### 3a. Hours and pace

| Programme | Total hours | Calendar duration | Hours per week |
|---|---|---|---|
| ADIVAS Data Science | 312 (scheduled, trainer-led) | 24 weeks (about 5.5 months) | 13 |
| R1 IBM Data Science | not stated (178 summed) | 4 months | 10 |
| R2 IBM Data Analyst | not stated (180 summed) | 4 months | 10 |
| R3 Google Data Analytics | over 180 stated (152 summed) | 6 months | 10 |
| R4 Michigan Applied DS Python | not stated (about 137 summed) | about 3 months | 10 |
| R5 Machine Learning Specialization | about 95 summed | 2 months | 10 |
| R6 IIT Madras Diploma level | not stated (27 credits) | 1 to 2 years | 15 per course per week |
| R7 NPTEL Data Science for Engineers | not stated | 8 weeks (second-hand) | not stated |
| NQR Data Scientist qualification (standard) | 630 notional, of which 120 on-the-job | not stated | not stated |

Reading: ADIVAS at 312 hours is 1.7 to 3.3 times the MOOC hour estimates, roughly half the full job-role qualification, and its 13 hours a week sits between the MOOC 10 and the IIT Madras 15 per course. Because ADIVAS hours are scheduled with a trainer and live labs, that depth difference is expected and defensible.

### 3b. Topics and assessment

| Area | ADIVAS | R1 | R2 | R3 | R4 | R5 | R6 | NQR standard |
|---|---|---|---|---|---|---|---|---|
| Python | Yes, with testing and reproducibility | Yes | Yes | Intro | Yes | Yes | Yes | n/a (not itemised) |
| SQL | Yes, incl. joins, CTEs, window functions | Yes | Yes | Yes | No | No | Yes (in related courses) | Data collection unit |
| pandas, cleaning, EDA | Yes | Yes | Yes | Yes | Yes | No | Yes | Yes |
| Visualisation / dashboards | Matplotlib charts only | Yes | Yes (Cognos, Tableau, Plotly) | Yes (Tableau) | Yes | No | Business analytics option | Yes (120 h unit) |
| Probability and inference | Strong (Bayes, CI, bootstrap, permutation, A/B) | Light | Light | Light | Some (t-tests) | Light | Part of ML foundations | Inferential analysis |
| Classic ML | Yes (linear, logistic, kNN, trees, ensembles, clustering, PCA) | Yes | Regression only | No | Yes | Yes | Yes | Yes |
| Leakage, validation, tuning | Strong | Light | Light | No | Light | Some | Not itemised | Validation unit |
| Metrics, calibration, thresholds | Strong | Light | Light | No | Light | Some | Not itemised | Validation unit |
| Fairness, privacy, model card | Yes | Not itemised | Not itemised | Not itemised | Not itemised | Not itemised | Not itemised | Risk analysis unit |
| Model serving (API) | Yes (local) | Not itemised | No | No | No | No | Not itemised | Not itemised |
| Git and reproducibility | Strong | Not itemised | Not itemised | Not itemised | Not itemised | Not itemised | Not itemised | Not itemised |
| Generative AI / LLMs | Only as a checked assistant; no teaching unit | Dedicated course | Dedicated course (optional) | Short AI job-search course | No | No | Deep learning and generative AI option | Not itemised |
| Neural networks / deep learning | No | Not itemised | No | No | No | Yes | Option | Not itemised |
| Text, networks, recommenders, reinforcement learning | No | Not itemised | No | No | Text, networks | Recommenders, RL | Deep learning option | Not itemised |
| APIs, scraping | No | Not itemised | Yes | No | No | No | Not itemised | Data collection unit |
| Linear algebra, calculus basics | No | Not itemised | Not itemised | No | No | Maths explained as it arises | Not itemised | Not itemised |
| Business framing and communication | Framing sheets, memos, demo | Yes | Yes | Strong | No | No | Business courses | Yes |
| Employability / career | None (a separate ADIVAS course exists) | Yes | Yes | Yes | No | No | No | 60 h unit |
| Assessment / project | Weekly checkpoints, viva, six labs, a reproducible capstone (30%) | Projects, capstone | Projects, capstone | Case study | Projects | Graded assignments | Online assignments, quizzes, exam | not itemised |

"Not itemised" means the page did not show it, not that it is absent.

### 3c. Topics ADIVAS covers that the references mostly do not
- Data leakage taught as a named, tested skill (target, preprocessing, time leakage; Pipeline and ColumnTransformer).
- Reproducibility and Git for notebooks, tests for data code, a clean-clone rebuild.
- Probability depth: Bayes rule, bootstrap, permutation tests, experiment design, multiple comparisons.
- Metric choice from the cost of errors, calibration, threshold selection, error analysis, model cards, group fairness check.
- SQL beyond basics (CTEs, window functions) taught with join row-count checks.
- Serving one saved model through a small validated API.

### 3d. Topics the references cover that ADIVAS misses
- A generative AI unit (IBM data science, IBM data analyst, IIT Madras track option, Microsoft vendor guide).
- Dashboards and business-intelligence tools (IBM analyst, Google). ADIVAS has a separate Data Analytics and Power BI course; this should be stated as a prerequisite or companion path, not duplicated.
- Neural-network basics (R5, IIT Madras option).
- Text mining or other data types (R4); web APIs and scraping (R2).
- Linear algebra (NPTEL, second-hand).
- Employability and portfolio work (R1-R3, NQR 60 h).
- Experiment tracking, pipelines, monitoring after deployment (the vendor guide).

### 3e. Possibly outdated for 2026 and the near future
- No teaching of generative AI and language models: how embeddings, prompts and retrieval work, how to evaluate them and where they fail. The plan only uses an AI assistant as a coding aid.
- No monitoring or drift: the course stops at a local API.
- No time-series modelling beyond a time-series cross-validation mention.
- Responsible AI and privacy are present (week 21) but compressed into one week; no mention of how local data-protection rules apply (the plan flags this for review).
- Explanation and uncertainty are good; nothing on data versioning or experiment tracking.
- Positive: the plan already covers recent pandas behaviour (Copy-on-Write), leakage-safe Pipelines, and checked AI use.

## 4. Recommendation

Keep the total at 312 hours and the 24-week calendar, but rebalance inside it. The hours sit between the self-paced certificates (about 95 to 180 summed hours) and the full job-role qualification (630 notional hours, of which 510 are not on-the-job), which is a reasonable place for a trainer-led Advanced programme that ends in a graded capstone. The standard pace of 13 hours a week over 24 weeks is a sensible calendar: it is about 5.5 months, longer than the MOOC estimates because it includes live labs and viva checks. The content gap is not size but currency: no generative AI teaching and no post-deployment thinking. Free about 15 to 20 hours by trimming overlap, and spend them on those two areas rather than extending the course.

- Total hours: keep 312. Do not lengthen; lengthening would move it toward the 630-hour job-role standard without the on-the-job component. Do not shorten; the leakage, statistics and capstone work is the differentiator.
- Standard pace: 13 hours a week, 24 weeks.
- Intensive pace: 26 hours a week gives 12 weeks. Probably too fast for statistics and modelling to settle; 20 hours a week gives 15.6, so 16 weeks, is the more defensible intensive option, with the capstone kept at full length.
- Weekend pace: 8 hours a week (two 4-hour days) gives 39 weeks; 6.5 hours a week gives 48 weeks. Suggest 39 weeks, with a short revision week every 8 weeks.
- Add (target about 15 to 20 hours): a generative AI and language-model unit (embeddings, prompting, retrieval, evaluation, failure modes, privacy of data), a model monitoring and drift unit (about 3 hours), and a short time-series forecasting practice (about 4 hours).
- Move: bring the privacy and fairness material earlier than week 21, with a short recap before the capstone; add a data-versioning note to the reproducibility weeks.
- Trim: merge weeks 10 and 11 (chart choice, spread, mean versus median, outliers, Simpson's paradox) into roughly one and a half weeks; tighten week 1 to 3 Python refresh for learners who pass the diagnostic. Use the freed hours for the additions above.
- Drop: nothing core. Consider moving hand-computed clustering and some "by hand" repeats to homework.
- Link out, not in: dashboards and BI belong to the Data Analytics and Power BI course; deep learning belongs to AI and Machine Learning and Generative AI courses. Say so in prerequisites and next steps.
- Confidence: medium. Reasons for medium rather than high: the reference hours are self-paced learner estimates, some were summed by me, and the Google page contradicts itself; the NPTEL page would not load, so its details are second-hand; the demand-side statistics (World Economic Forum) could not be opened, so the recommendation rests on role-standard, vendor and provider evidence, not on a verified demand figure. Reasons it is not low: the NQR standard and several provider pages were opened directly and point the same way on topic coverage.

## 5. Unverified

- World Economic Forum Future of Jobs Report 2025: pages returned 403 and the PDF exceeded the fetch size limit. No figure quoted. Secondary summaries disagree on at least one headline number.
- ACM final report (2021): the PDF returned 403; the task-force page opened but lists no competency areas or final date. The 2021 release date comes from search results only.
- NPTEL Data Science for Engineers: the live page did not load its content; the archive page returned 404. Duration of 8 weeks, syllabus weeks and exam format come from search summaries and a university equivalence sheet. Weekly hours and total hours are not stated anywhere I could open.
- NQR Junior Data Analyst qualification: PDF returned binary; not read.
- A claimed code "SSC/Q2101" for a data scientist pack was not found; the NQR page shows code QG-06-IT-045952025-V2-NASSCOM instead. The older "SSC/Q8104, Level 8" curriculum seen in search results was not opened.
- Harvard (edX) Data Science Professional Certificate: page opened but showed only a title and navigation; excluded.
- Coursera and IBM hour totals marked "summed" are my addition of per-course figures. Coursera durations change by listing date.
- The Microsoft guide shows content last updated 2026-06-01 and the retirement notice, but I did not open the exam's successor or replacement page.
- Entry requirements of the NQR qualification are ambiguous (garbled table).
- No salary, hiring or job-count statistics were verified; none are used.
- Whether ADIVAS learners need a statistics or algebra refresher (already a review note in the plan) was not tested against any source.
