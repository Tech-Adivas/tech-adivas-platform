# Benchmark: DPDT, Diploma in Python & Database Technology (dpdt, ADV26-013)

- Date: 2026-10-14
- Method: read the ADIVAS plan (content/curriculum-2026/dpdt.json, briefs/dpdt.json, STYLE.md), then opened public pages with a text-only fetcher (WebFetch) and ran web searches. No browser was used.
- Limits: a text-only fetcher cannot run scripts or read compressed PDFs; several official pages failed (listed in section 6). Facts marked "(search snippet)" came from a search-result summary, not a page I opened, and must be re-checked. All wording is paraphrased. No fees or prices are included.

## 1. ADIVAS programme as planned

288 hours over 24 weeks, 12 hours a week, Intermediate, no prior programming or database experience. Six modules: M1 Python foundations and OOP (40.3 h); M2 data structures, exceptions and files (51.8 h); M3 SQL relational design and normalisation (51.8 h); M4 joins, transactions, indexes and CRUD (51.8 h); M5 Python database access, testing and security (46.1 h); M6 a database-backed Flask application (46.2 h). Framework weights: labs 25%, knowledge checks 20%, assignments 25%, capstone 30%. Stack: Python 3, MySQL with Workbench or DBeaver, mysql-connector-python, pytest, Flask, Git.

## 2. Reference programmes (only what each page states)

| # | Provider and programme | URL opened | Duration | Hours per week | Total hours | Level | Main topics | Assessment / project |
|---|---|---|---|---|---|---|---|---|
| R1 | University of Michigan on Coursera: Python for Everybody (5 courses) | https://www.coursera.org/specializations/python | header "2 months at 10 hours a week"; page also says most learners need about 8 months | 10 (header) | course hours 17 + 20 + 19 + 14 + 9 = 79 (my sum) | Beginner | Python data structures, files, dictionaries and tuples, regular expressions, web data (APIs, XML, JSON), object-oriented Python; one course (14 h) on relational databases, CRUD, multi-table storage and design | Capstone: build an application that retrieves, processes and visualises data |
| R2 | Meta on Coursera: Database Engineer Professional Certificate (9 courses) | https://www.coursera.org/professional-certificates/meta-database-engineer | header "6 months at 6 hours a week"; FAQ says about 3 months at 10 hours a week (the page gives both) | 6 or 10 (as above) | course hours 27 + 16 + 32 + 18 + 45 + 40 + 19 + 18 + 11 = 226 (my sum) | Beginner | Databases intro, Git and GitHub, MySQL structures and management, advanced MySQL (stored procedures), Python, database clients (Python administering MySQL, Django), advanced data modelling, data warehousing, coding-interview preparation | Five projects: relational schema, a stored procedure, a Python app to administer MySQL, advanced data modelling, and a capstone MySQL solution for an app |
| R3 | Harvard CS50 (OpenCourseWare): CS50's Introduction to Databases with SQL | https://cs50.harvard.edu/sql/ | 7 weeks of material | not stated | not stated | not stated | Querying, relating, designing, writing, viewing, optimising, scaling | Weekly problem set plus a final project |
| R4 | NIELIT (Government of India), Delhi centre: Programming through Python short course | https://www.nielit.gov.in/sites/default/files/PDF/Training/Short_Term_Courses/ProgrammingThroughPython.pdf (did NOT open: certificate error; figures are search snippet) | 60 hours, 30 theory and 30 practical (search snippet) | not stated | 60 (search snippet) | basic computer knowledge needed | Collections 10 h, modules, I/O, exceptions, OOP, regular expressions, a 5-hour databases block, GUI | not stated |
| R5 | Python Institute: PCAP-31-03 Certified Associate in Python Programming, exam syllabus | https://pythoninstitute.org/pcap-exam-syllabus and https://pythoninstitute.org/pcap | exam only: 40 questions, 65 minutes; a successor PCAP-31-04 is scheduled for 31 Oct 2026 (stated on the pcap page) | n/a | n/a | associate; no formal prerequisites | Five blocks: modules and packages 12%, exceptions 14%, strings and encodings 18%, object-oriented programming 34%, miscellaneous (comprehensions, lambdas, closures, file I/O) 22% | 70% cumulative average to pass (as stated on the syllabus page) |
| R6 | Microsoft Learn: Azure Data Fundamentals (exam DP-900) | https://learn.microsoft.com/en-us/credentials/certifications/azure-data-fundamentals/ | exam only: 45 minutes, proctored | n/a | n/a | Beginner | Assessed areas: core data concepts, relational data considerations, non-relational data, analytics workloads | Exam; no project |
| R7 | NPTEL (IIT Kharagpur): Data Base Management System | https://nptel.ac.in/courses/106105175 (loaded only the title and instructors) | not stated on the page; a search snippet says 8 weeks via a third-party listing, unconfirmed | not stated | not stated | assumes programming and data structures (search snippet) | search snippet only: relational model, SQL, ER modelling, normalisation, query optimisation, transactions | not stated |

Also tried and not usable: Oracle MySQL training page (HTTP 403), NQR qualification file "Data Analysis with Python and SQL" (compressed PDF, unreadable by the fetcher).

## 3. Standards and market

Standards (job-role frameworks)
- IT-ITeS Sector Skill Council qualification pack "Software Programmer - Python" (SSC/Q0510), reported by a search snippet as NSQF level 4 with core units on verifying specifications and contributing to design (SSC/N0509) and developing, testing and running Python programs (SSC/N0511). The snippet said its handbook was marked valid to 17 November 2025, so current status is unknown. I could not open the pack itself.
- "Junior Software Developer" (SSC/Q0508): search snippet only; a NIELIT file lists proposed level 4, about 400 notional hours, 12th pass. Not opened.
- NIELIT/NQR standalone qualification "Data Analysis with Python and SQL": NCrF/NSQF level 5, approved at the 34th NSQC meeting (search snippet). The PDF could not be read.
- Read-across: the role frameworks pair Python programming with testing and design, and the NQR lists a Python plus SQL combination as a real upskilling standard. That supports the diploma's overall shape, but exact levels and hours are unverified.
- Secure database access: OWASP SQL Injection Prevention Cheat Sheet (opened https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html): lists prepared statements with parameterised queries first, properly built stored procedures second, allow-list input validation third, and strongly discourages escaping all input by hand. ADIVAS weeks 15 and 18 already follow this order.

Market (dated)
- Stack Overflow Developer Survey 2025, technology page (opened https://survey.stackoverflow.co/2025/technology): Python used by 57.9% of all respondents and 54.8% of professional developers; SQL 58.6% and 61.3%; PostgreSQL 55.6% and 58.2%; MySQL 40.5% and 39.6%. Language question: 31,771 respondents; database question: 26,083.
- Read-across: Python and SQL are both among the most used tools, and PostgreSQL is used by more respondents than MySQL. A MySQL-based course should say clearly that the SQL ideas transfer, and show the main dialect differences.
- I did not find a separate dated Indian demand figure for Python plus database roles in this session (see section 6).

## 4. Comparison

| Dimension | ADIVAS plan | References |
|---|---|---|
| Total hours | 288 | 79 (R1, Python plus one database course), 226 (R2, Python, MySQL, Git, Django, warehousing, interview prep; my sums), 60 for a short Python course (R4, snippet). ADIVAS is the longest, with the most hands-on lab time. |
| Calendar | 24 weeks | R1 2 to 8 months depending on the page, R2 3 to 6 months, R3 7 weeks. ADIVAS is in the same range as R1 and R2 at its stated pace. |
| Hours per week | 12 | 10 (R1), 6 to 10 (R2). ADIVAS asks slightly more than the self-paced programmes. |
| Topics | Python OOP, collections, files, logging, pytest; SQL design, normalisation, joins, transactions, locks, indexes, EXPLAIN, views; connector, repository layer, security; Flask app | Same core in R1, R2, R3. |
| Assessment / project | Weekly checkpoints, module vivas, five-table Flask capstone with tests, README and demo | Projects in R1, R2, R3. ADIVAS adds a viva and security review. |

Topics ADIVAS covers that the references do not (in the pages I read)
- Isolation levels, lost updates and row locks demonstrated in two sessions.
- Index cost on writes, EXPLAIN before and after, and slow-query diagnosis inside the app.
- SQL injection demo in an isolated sandbox, least-privilege database user, password hashing, failed-login logging.
- Repository-layer design with pytest fixtures on a separate test database; integration tests of a web app.
- Structured checked use of an AI assistant (none of the pages opened mention it for this subject).

Topics the references cover that ADIVAS misses
- Stored procedures and triggers (R2 stored procedures; also MySQL stored objects, https://dev.mysql.com/doc/refman/8.4/en/stored-objects.html, opened).
- Window functions (MySQL docs page opened: https://dev.mysql.com/doc/refman/8.4/en/window-functions-usage.html); no reference lists them explicitly, but they are common in reporting SQL.
- Non-relational data and transactional versus analytical workloads (R6); data warehousing (R2).
- Python items in the PCAP syllabus (R5): class versus instance variables, polymorphism and isinstance, lambdas with map and filter, closures, assert, the exception hierarchy.
- Regular expressions and web APIs (R1, R4); these overlap with the sibling Full Stack and Data Science programmes, so I do not recommend adding them.
- A second database engine: R1 and Python's own sqlite3 module (page opened: https://docs.python.org/3/library/sqlite3.html) use SQLite; its placeholder is ? where mysql-connector uses %s, and the page warns against string formatting.
- An ORM idea, for example SQLAlchemy (not opened; named from general knowledge, so treat as a concept only), and Django in R2.

Outdated or at risk for 2026
- R5 notes a new PCAP version on 31 October 2026; avoid naming exam versions in the plan.
- The MySQL authentication plugin and connector parameter style change between releases (already in reviewNotes).
- Hand-escaping of SQL is discouraged by OWASP; the plan correctly avoids it.

## 5. Recommendation

Keep 288 hours. The sums for R1 (79) and R2 (226) are lower, but those are self-paced video courses; the ADIVAS total includes supervised labs, module vivas and a tested capstone. Lengthening is not supported by the evidence. Shortening would cut the lab time that supports the 30% capstone.

- Hours: keep 288 (confidence in this point: medium).
- Standard pace: 24 weeks at 12 h. Reasonable for college learners and working adults on a part-time schedule. For Class 11-12 students 12 h a week on top of school is heavy; offer 8 h a week, which by arithmetic is 36 weeks (288 / 8). Do not shorten the content.
- Intensive: 24 h a week gives 12 weeks (288 / 24); suitable only for full-time college or professional learners, and weeks 14 to 16 and 20 would need extra support.
- Weekend: two 6-hour days gives 12 h a week and the same 24 weeks; two 8-hour days gives 16 h a week and 18 weeks (288 / 16).
- Add inside existing hours, as small items: window functions (week 13), stored procedure and trigger as a read-and-run demo (week 16), non-relational and workload ideas (week 8), the ORM idea as a short demo with SQL kept visible (week 19), SQLite and PostgreSQL dialect notes alongside parameter styles (week 18), class versus instance variables, polymorphism and lambda with sorted (weeks 3, 4), type hints (week 5), assert and exception hierarchy (week 6), pull requests for peer review (week 23).
- Move: none.
- Drop or shrink: nothing dropped. If time is tight, shorten the natural-versus-surrogate-key discussion in week 10 and the denormalisation item in week 12.
- Do not add: Django, regular expressions, web APIs, data warehousing and data analysis libraries; they belong to the Full Stack and Data Science siblings or to a later course.
- Confidence: medium. Only about five comparable pages opened with usable detail, none of them gave taught hours for a full diploma of this kind, and the Indian skill-standard files could not be read.

## 6. Unverified

- NIELIT Delhi "Programming through Python" PDF (certificate error); figures are from a search snippet.
- NPTEL DBMS page showed only title and instructors; duration and topics unconfirmed.
- Python Institute: exam details were read, but no training hours exist for it.
- IT-ITeS SSC qualification packs SSC/Q0508 and SSC/Q0510, and the NQR "Data Analysis with Python and SQL" file: codes, levels, hours and validity are from search snippets; the files were not opened.
- Oracle MySQL training and certification pages (HTTP 403); no MySQL vendor skill outline was confirmed.
- No dated Indian demand source for Python plus database roles was opened in this session; the Stack Overflow figures are global, not India-specific.
- SQLAlchemy and Django content was not opened.
