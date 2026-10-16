# Benchmark: DSE, Diploma in Software Engineering (dse, ADV26-014)

- Date: 2026-10-14
- Method: read the ADIVAS plan (content/curriculum-2026/dse.json, briefs/dse.json, STYLE.md), then opened public pages with a text-only fetcher (WebFetch) and ran web searches. No browser was used.
- Limits: a text-only fetcher cannot run scripts or read compressed PDFs. The NPTEL pages loaded empty or as unreadable PDFs, the NIELIT PDF raised a certificate error, and the NQR PDF was unreadable. Facts marked "(search snippet)" come from a search summary, not a page I opened. All wording is paraphrased; no fees or prices are included.

## 1. ADIVAS programme as planned

288 hours over 24 weeks, 12 hours a week, Intermediate. Six modules: M1 C programming and memory (40.3 h); M2 C++ OOP and STL basics (51.8 h); M3 algorithms, data structures and files (51.8 h); M4 Git, debugging and unit testing (51.8 h); M5 requirements, modular design and security (46.1 h); M6 team project (46.2 h). Framework: labs 25%, knowledge checks 20%, assignments 25%, capstone 30%. Week 5 (pointers) and week 17 (linked list) are tied to existing lessons.

## 2. Reference programmes (only what each page states)

| # | Provider and programme | URL opened | Duration | Hours per week | Total hours | Level | Main topics | Assessment / project |
|---|---|---|---|---|---|---|---|---|
| R1 | Duke University on Coursera: Introductory C Programming Specialization (4 courses) | https://www.coursera.org/specializations/c-programming | 5 months on the header; the FAQ says about 4 weeks per course | 10 on the header; 6 to 8 in the FAQ | 19 + 20 + 21 + 24 = 84 (my sum) | Beginner | Problem-solving process, functions, compile/run/test/debug, pointers, arrays, recursion, strings, file I/O, dynamic memory | Sorting algorithm and a Monte Carlo poker-probability project |
| R2 | UC Santa Cruz on Coursera: Coding for Everyone, C and C++ Specialization | https://www.coursera.org/specializations/coding-for-everyone | 4 weeks to complete on the header; FAQ says about 80 hours | 10 | 12 + 10 + 15 + 15 = 52 (my sum); the page's FAQ says about 80 | Beginner | C syntax, control, functions, arrays, debugging, command-line arguments; converting C to C++, container classes, STL, inheritance, shortest-path algorithm, game-playing algorithms | Applied project with exercises in every module and a final practical assessment |
| R3 | IBM on Coursera: Applied Software Engineering Fundamentals Specialization (Python based) | https://www.coursera.org/specializations/software-engineering-fundamentals | 2 months on the header; FAQ says 2 to 3 months | 10 on the header; FAQ says 8 to 10 | 60 to 75 (FAQ); courses 15 + 11 + 17 + 24 + 12 = 79 (my sum) | Beginner | SDLC, Git and GitHub with branches and pull requests, Linux shell and cron, Python and OOP, unit testing, a small web app | Open-source repository exercise, Bash backup script, Python web app with unit tests |
| R4 | MIT OpenCourseWare: 6.S096 Effective Programming in C and C++ (January 2014, so old) | https://ocw.mit.edu/courses/6-s096-effective-programming-in-c-and-c-january-iap-2014/ | 4-week January term | not stated | not stated | Undergraduate | OOP, memory management, why C and C++, optimisation | Weekly coding assignments and a final project |
| R5 | Harvard CS50x (edX / Harvard) | https://www.cs50.harvard.edu/x/ | 11 weeks of material (weeks 0 to 10) | not stated | not stated | Introductory, no experience needed | Scratch, C, arrays, algorithms, memory, data structures, Python, SQL, web | Weekly problem sets and a required final project; emphasis on correctness, design and style |
| R6 | learncpp.com (free tutorial site) | https://www.learncpp.com/ | not stated | not stated | not stated | no formal level; starts with no experience | Basics, debugging, error handling, references and pointers, classes, vector, operator overloading, move semantics and smart pointers, inheritance, virtual functions, templates, exceptions, I/O | None stated |
| R7 | NPTEL / IIT Kharagpur: Programming in Modern C++ (Prof. Partha Pratim Das) | https://nptel.ac.in/courses/106105234 | not stated (page loaded empty); a search snippet for a different run of a C++ course mentioned 8 weeks | not stated | not stated | not stated (snippet: assumes basic C and data structures) | not stated | not stated |

Not usable: Coursera C++ pages I guessed at returned 404; the NPTEL syllabus PDFs were unreadable.

## 3. Standards and market

- SWEBOK Guide, IEEE Computer Society (page opened: https://www.computer.org/education/bodies-of-knowledge/software-engineering). Current version is V4.0 with an update labelled v4.0a dated 25 September 2025; 18 knowledge areas including requirements, architecture, design, construction, testing, operations, maintenance, configuration management, quality and security. ADIVAS covers requirements, design, construction, testing, configuration management and security in outline; operations, maintenance, economics and management appear only lightly.
- OWASP Top 10:2025 (page opened: https://top10.owasp.org/2025). Ten categories: Broken Access Control, Security Misconfiguration, Software Supply Chain Failures, Cryptographic Failures, Injection, Insecure Design, Authentication Failures, Software or Data Integrity Failures, Security Logging and Alerting Failures, Mishandling of Exceptional Conditions. It is web-focused, but injection, insecure design and exceptional conditions apply to C and C++ programs too.
- NIST Secure Software Development Framework (page opened: https://csrc.nist.gov/projects/ssdf, page updated 6 October 2026): SP 800-218 version 1.1 plus SP 800-218A for generative AI; four practice groups: prepare the organisation, protect the software, produce well-secured software, respond to vulnerabilities.
- India: a search summary reported the NASSCOM Junior Software Developer qualification file (NSQF level 4, about 400 notional hours, an older 2015 version) and Software Developer Associate (SSC/Q0511, level 3); NIELIT lists a Software Developer Associate course of 210 hours aligned to level 3 (search snippets only; I could not open any of these files). No NASSCOM pack was confirmed to require C or C++.
- Market: the Stack Overflow Developer Survey 2025 technology page opened (https://survey.stackoverflow.co/2025/technology) but the text I received did not include the C or C++ figures, so I quote none. It did state VS Code at 75.9% and GitHub at 81.1% among collaboration tools, which supports teaching VS Code and GitHub.

## 4. Comparison

| Dimension | ADIVAS plan | References |
|---|---|---|
| Total hours | 288 | C or C++ courses 52 to 84 h (R1, R2); software engineering fundamentals 60 to 79 h (R3). ADIVAS is about 3.5 to 5.5 times longer because it adds data structures, files, testing, Git, design, security and a team project. |
| Calendar | 24 weeks | 4 weeks to 5 months for single specialisations; 11 weeks for CS50x. |
| Hours per week | 12 | 10 on Duke, UCSC and IBM headers. ADIVAS is slightly heavier per week. |
| Topics | C, C++ OOP, STL, algorithms, data structures, files, Git, debugging, testing, requirements, design, security, team project | Same C and C++ core in R1, R2, R5, R6. Engineering practice (Git, SDLC, shell) in R3. |
| Assessment | Labs, checks, assignments, capstone with viva | Projects and problem sets in all; none state a viva. |

Covered by ADIVAS and not found in the references I opened: sanitizers and static analysis, test-first unit tests, a CI run, threat thinking, code review and merge-conflict practice, a requirements traceability table, and a checked-AI-use habit.

Found in references and missing before this revision: command-line arguments (R2), templates (R6), graph search and shortest path (R2, R5), shell basics (R3). These were added inside existing hours.

Still not covered: concurrency, lambdas in depth, build tools beyond Make (CMake), packaging and dependency management, databases and networking. Concurrency and deeper build tooling belong to the higher courses; the brief fixes the scope to C and C++.

Possibly dated: teaching raw new and delete before smart pointers is acceptable here because weeks 5 to 6 come before week 14, but the plan already teaches smart pointers as the default for ownership; a pre-2011 style would be outdated. No software version is stated in the plan, which is correct since I could not confirm current releases.

## 5. Recommendation

- Hours: keep 288. The extra time over the references is explained by the engineering practice and the 46-hour team project; shortening would cut the lab time that carries the 30% capstone. Lengthening is not supported.
- Calendar: 24 weeks at 12 h is reasonable for college learners and career changers with free time; for school learners it is heavy (12 h a week alongside classes), so offer them the weekend or an extended pace.
- Pace options (my arithmetic on 288 h): standard 12 h a week = 24 weeks; weekend 16 h a week (two 8-hour days) = 18 weeks; intensive 24 h a week = 12 weeks, suitable only for full-time learners.
- Added (inside existing hours): command line and argv, function and class templates, graphs and breadth-first search, OWASP 2025 and SSDF mapping, SWEBOK self-check.
- If the institute must trim: repeated sort-implementation practice in week 9 and the binary-file portion of week 11.
- Confidence: medium. Reasons: seven references opened but hours are mixed header and FAQ figures, the Indian qualification files and NPTEL pages could not be read, and no C/C++ demand figure was verified.

## 6. Unverified

- NPTEL C++ course duration, weeks and syllabus; NIELIT and NASSCOM qualification hours, codes and levels (search snippets only).
- Whether any Indian standard requires C or C++ specifically.
- C and C++ usage figures in the Stack Overflow survey (not in the text received).
- Current compiler, standard and tool versions (none named in the plan).
- Local (Madurai, Tamil Nadu) employer demand for C and C++ skills.
- Duke and UCSC FAQs disagree with their own headers on hours; neither figure is certain.
