# Benchmark: DACP, Diploma in Advanced Computer Programming (dacp, ADV26-012)

- Date: 2026-10-14
- Method: read the ADIVAS plan (content/curriculum-2026/dacp.json, briefs/dacp.json, STYLE.md), then opened public pages with a text-only fetcher (WebFetch) and ran web searches. No browser was used.
- Limits: a text-only fetcher cannot run scripts or read compressed PDFs. Several pages returned 404 or a certificate error (NIELIT site, two Coursera URLs I guessed). Facts marked "(search snippet)" came from a search summary, not a page I opened, and must be re-checked. All wording is paraphrased; no fees or prices are included. Coursera hours are the platform's own estimates.

## 1. ADIVAS programme as planned

288 hours over 24 weeks, 12 hours a week (4.8 theory, 7.2 lab), Intermediate. Six modules: M1 modern C++ and object-oriented design (40.3 h); M2 Python and standard libraries (51.8 h); M3 algorithms, structures and complexity (51.8 h); M4 SQL/MySQL and schema design (51.8 h); M5 Git, testing and AI-assisted code review (46.1 h); M6 database-backed application capstone (46.2 h). Weights: labs 25%, knowledge 20%, assignments 25%, capstone 30%.

## 2. Reference programmes (only what each page states)

| # | Provider and programme | URL opened | Duration | Hours per week | Total hours | Level | Main topics | Assessment / project |
|---|---|---|---|---|---|---|---|---|
| R1 | Packt on Coursera: Complete Modern C++ (3 courses) | https://coursera.org/specializations/packt-complete-modern-c-c-11-14-17 | 4 weeks | 10 | 12 + 10 + 8 = 30 (my sum) | Intermediate | C++11/14/17 syntax, smart pointers, OOP, operator overloading, inheritance, templates, exceptions and noexcept, STL, Big-O, threads, optional and variant | Library Inventory system project |
| R2 | Codio on Coursera: C++ Data Structures and Algorithms (3 courses) | https://www.coursera.org/specializations/codio-cpp-dsa | 12 weeks | about 4 | 13 + 16 + 16 = 45 (my sum) | Intermediate | Complexity, recursion, greedy, dynamic programming, searching, sorting, linked lists, stacks, queues, trees, heaps, hash tables, graphs, sets | Wordle solver; reservation system |
| R3 | University of Michigan on Coursera: Python for Everybody | https://www.coursera.org/specializations/python | 2 months per the header (FAQ says most take about 8) | 10 | 17 + 20 + 19 + 14 + 9 = 79 (my sum) | Beginner | Python basics, data structures, files, regular expressions, web data and APIs, databases with Python, visualisation | Capstone data retrieval and visualisation project |
| R4 | Harvard CS50P: Introduction to Programming with Python | https://cs50.harvard.edu/python/ | ten weeks of material | not stated | not stated | Introductory | Functions, conditionals, loops, exceptions, libraries, unit tests, file I/O, regular expressions, OOP | Weekly problem sets and a final project |
| R5 | UC San Diego on Coursera: Data Structures and Algorithms (6 courses) | https://www.coursera.org/specializations/data-structures-algorithms | 5 months | 10 | 41 + 23 + 55 + 19 + 27 + 17 = 182 (my sum) | Intermediate | Algorithmic techniques, data structures, graphs, strings, flows, hard problems | Graph and genome projects; shortest-routes capstone |
| R6 | learncpp.com (free tutorial) | https://www.learncpp.com/ | not stated | not stated | not stated | not stated | Chapters on functions, references, classes, containers and algorithms, lambdas, operator overloading, smart pointers and move semantics, inheritance, templates, exceptions, streams, C++11 to C++23 updates | none stated |
| R7 | NPTEL / SWAYAM, Chennai Mathematical Institute: Programming, Data Structures and Algorithms using Python (search snippet via Class Central, page not opened) | not opened; search result at classcentral.com | 8 weeks | not stated | not stated | no programming assumed | Python, binary search, sorting, Big-O, dictionaries, exceptions and files, backtracking, stacks, queues, heaps, classes, linked lists, BSTs, memoisation, dynamic programming | weekly assignments and two exams |

Not found: a comparable SQL/MySQL specialisation page (two Coursera URLs gave 404; the NIELIT site did not open). SQL depth is therefore judged from R3 (database course of 14 hours) and the standards below.

## 3. Standards and market

- NQR (National Qualifications Register), Junior Software Developer, NASSCOM, IT-ITeS: NSQF level 4, 420 notional hours (390 hours of software development and testing assistance plus 30 hours of employability skills). Page opened: https://www.nqr.gov.in/qualifications/13434
- NQR, IT Software Solutions for Business, NASSCOM: NSQF level 4.5, 510 notional hours (180 theory and 330 practical); modules include analysis and design, development 180 h, testing 60 h, problem solving 90 h. The page shows validity until 06/02/2026, so its current status needs checking. Page opened: https://nqr.gov.in/qualifications/10722
- Stack Overflow Developer Survey 2025 (technology page): SQL used by 58.6% of all respondents, Python 57.9%, MySQL 40.5%, C++ 23.5%; among professional developers SQL 61.3%, Python 54.8%, MySQL 39.6%, C++ 21.8%. https://survey.stackoverflow.co/2025/technology (opened).
- MySQL 8.4 Reference Manual opened (https://dev.mysql.com/doc/refman/8.4/en/); I could not confirm from the text that it is the long-term-support series.
- Search snippet only: the NQR files show another Software Developer Associate pack (SSC/Q0511) at NSQF level 3 (third-party copy). Not relied on.
- Skills-demand reports: not re-opened for this programme; the dated NASSCOM and India Skills Report items in benchmark/core-java-foundation.md (opened 2026-10-14) are the only ones I would cite, and they describe slow entry-level hiring and AI literacy as a requirement.

## 4. Comparison

| Dimension | ADIVAS DACP | References |
|---|---|---|
| Total hours | 288 | R1 30, R2 45, R3 79, R5 182 (all platform estimates); NQR packs 420 and 510 notional hours. ADIVAS spans C++, Python, algorithms, SQL and a capstone, which no single reference does; the closest bundle (R1 + R2 + R3 + R5) is about 336 h by my sum. |
| Calendar | 24 weeks | 4 weeks to 5 months per specialisation |
| Hours per week | 12 | 10 (R1, R3, R5), about 4 (R2) |
| Topics | Modern C++ OOP, RAII, templates, STL; Python and pytest; Big-O, lists, trees, hashing, sorting; MySQL 3NF, joins, indexes; Git, CI, AI review; capstone | See below |
| Assessment | Labs, checks, assignments, 30% capstone with viva | Projects in R1, R2, R3, R5; problem sets and final project R4; exams R7 |

ADIVAS covers that references do not: a C++ and Python combined path, MySQL schema design with EXPLAIN, parameterised queries and SQL injection defence, least-privilege database users, Git conflict handling, CI, a checked-use-of-AI-code-review unit, and a trainer viva.

References cover that ADIVAS lacked before this revision: move semantics and the rule of five or zero (R1, R6), optional and variant (R1), heaps and priority queues, graphs and breadth/depth-first search, greedy and dynamic programming (R2, R5, R7), argparse-style command-line tools (not stated in the references; common practice), CMake. Also left out on purpose: threads and concurrency (R1), advanced graph algorithms, string algorithms, flows (R5), web data and APIs (R3), regular expressions (R3, R4).

Outdated or at risk for 2026: none of the topics is obsolete. Naming a compiler, Python or MySQL version should be avoided; the plan says "C++17 or later", which is acceptable. SQL window functions depend on the installed server, so the plan says "if the installed server supports them".

## 5. Recommendation

- Hours: keep 288 (confidence medium). The programme combines four subject areas that references teach as separate 30 to 180 hour tracks, and the NQR developer packs run 420 to 510 notional hours; shortening would cut the lab time that carries the capstone. Lengthening has no evidence, because the missing topics fit inside existing hours.
- Calendar: 24 weeks at 12 hours is reasonable for college learners (two lab sessions a week) but heavy for working adults and school learners, since the references use 10 hours or fewer. For those two groups consider an alternative with 8 hours a week, which by simple arithmetic is 36 weeks.
- Pace options (my arithmetic): standard 12 h a week = 24 weeks; intensive 24 h a week = 12 weeks (full-time college or career-change learners only); weekend two 6-hour days = 12 h a week = 24 weeks, or three-day weekends of 18 h = 16 weeks.
- Added inside existing hours: CMake demo, move semantics, optional and variant, argparse, heaps and priority queues, graph search, first dynamic programming step, window functions, and checking AI-written tests.
- Do not add: threads and concurrency, graph flows, string algorithms (they belong to an advanced or Software Engineering course; see `dse`, `dajp`, `ddn`, which are separate).
- Move: nothing structural; week 12 (structure choice, failure analysis, first SQL look) and week 14 stay crowded, so the institute may split them.
- Confidence: medium. Only seven references, two NASSCOM packs read from NQR pages, hours are platform estimates, and SQL benchmarking was thin.

## 6. Unverified

- NPTEL / CMI course page (read via search snippet only).
- Any NIELIT or university diploma syllabus for advanced programming: the NIELIT pages did not open.
- Whether the NQR packs above are still current (the IT Software Solutions page showed an expiry date of 06/02/2026).
- Whether MySQL 8.4 is long-term support (general knowledge, not confirmed on the opened text), and server support for window functions.
- Current NASSCOM demand figures for C++ and Python developers.
