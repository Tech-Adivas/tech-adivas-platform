# Benchmark: Python Foundation (ADV26-031)

- Programme id: `python-foundation-programming-foundation-with-python`
- Date of research: 2026-10-14
- ADIVAS plan compared: 48 hours, 8 weeks, 6 hours a week, Beginner (new 2026 plan; six modules, week-by-week lab plan, capstone command-line app with README, tests and Git).
- Method: text-only fetcher (WebFetch) and web search; no browser. Only what a page stated is recorded; otherwise "not stated". Facts are paraphrased. No fees or prices are included.
- Limits: several pages are JavaScript-driven and returned empty shells (NPTEL); some sites returned 403/404/errors; the CBSE PDF was compressed and could not be read as text. Search-engine summaries are marked as such and are NOT treated as opened pages. A summariser model processed each fetched page, so small extraction errors are possible.

## 1. Reference programmes (pages actually opened)

| # | Provider | Programme | URL opened | Duration | Hours/week | Total hours | Level | Main topics | Assessment / project |
|---|---|---|---|---|---|---|---|---|---|
| R1 | University of Michigan (Coursera) | Programming for Everybody (Getting Started with Python) | https://www.coursera.org/learn/python | 2 weeks | 10 | Module times on the page add up to 17 h; no total stated | Beginner | Why program, installing, variables and expressions, conditionals, functions, loops | Chapter quizzes, 9 assignments (some AI-graded), small pay-calculator style programs |
| R2 | Dr Charles Severance (py4e.com) | Python for Everybody | https://www.py4e.com/lessons | not stated | not stated | not stated | no programming background needed | 17 chapters: install, variables, conditionals, functions, loops, strings, files, lists, dictionaries, tuples, regular expressions, networking, web services, OOP, databases, visualisation | not stated |
| R3 | Harvard (CS50) | CS50's Introduction to Programming with Python | https://cs50.harvard.edu/python/ | 10 weeks of material (weeks 0-9) | not stated | not stated | Introductory, with or without prior experience | Functions and variables, conditionals, loops, exceptions, libraries, unit tests, file I/O, regular expressions, OOP, miscellany | One problem set a week; a final project is required |
| R4 | MIT OpenCourseWare | 6.100L Introduction to CS and Programming using Python (Fall 2022) | https://ocw.mit.edu/courses/6-100l-introduction-to-cs-and-programming-using-python-fall-2022/ | not stated | not stated | not stated | Undergraduate; little or no prior programming | Page lists only recursion explicitly; materials are problem sets, finger exercises, programming assignments | Problem sets; exams not mentioned |
| R5 | Google for Education | Google's Python Class | https://developers.google.com/edu/python | Page says material came from a 2-day in-house class; online duration not stated | not stated | not stated | Needs a little prior programming | Set-up, intro, strings, lists, sorting, dicts and files, regular expressions, utilities | Four coding exercises (baby names, copy special, log puzzle, basic) |
| R6 | Python Software Foundation / docs.python.org | The Python Tutorial | https://docs.python.org/3/tutorial/index.html | not stated | not stated | not stated | NOT for first-time programmers (page says so) | Interpreter, control flow, data structures, modules, I/O, exceptions, classes, standard library tour, virtual environments | not stated |
| R7 | IIT Ropar / NPTEL (SWAYAM) | NOC: The Joy of Computing using Python | https://nptel.ac.in/courses/106106182 | not stated (page showed only "Loading about course data") | not stated | not stated | not stated | not stated | not stated |
| R8 | Chennai Mathematical Institute / NPTEL | Programming, Data Structures and Algorithms using Python | https://nptel.ac.in/courses/106106145 (opened, empty shell) | not stated on the page | not stated | not stated | not stated | not stated on the page | not stated on the page |

Search-summary only (not opened, treat as a lead): a third-party listing summary of the NPTEL/CMI course (Class Central, which returned 403 when fetched) describes 8 weeks, no prior programming needed, weekly assignments and a proctored exam, with weeks 5 covering exceptions and files, and later weeks on algorithms and data structures (sorting, stacks, trees, dynamic programming). Verify on the live NPTEL page before relying on it.

Also opened for topic breadth only: W3Schools Python tutorial (https://www.w3schools.com/python/): full topic list including sets, match, JSON, regex, pip, virtualenv, classes and file handling; no duration or assessment stated.

## 2. Standards and market

Opened and confirmed:
- NQR (National Qualifications Register) entry for **Junior Software Developer**, code QG-04-IT-03649-2025-V2-NASSCOM, https://www.nqr.gov.in/qualifications/13434 : NSQF level 4; 420 notional hours (90 theory, 240 practical, 30 employability, 60 on-the-job training); entry is Class 12 pass with no experience (or Class 10 plus 3 years' experience); valid until 18 Feb 2028. The page describes writing, testing and debugging code in Python, Java or JavaScript, Git, Agile, code reviews and learning Gen-AI tools. It lists no specific Python competencies. Implication: ADIVAS's 48 hours is a small part of a job-role qualification (about 11% of 420 notional hours), so it should be positioned as a foundation, not a job-ready programme.
- PCEP (Python Institute entry certification), https://pythoninstitute.org/pcep : entry level, no prerequisites, 30 questions, 40 minutes; topics: basic terms, syntax, literals, variables, numeral systems, operators, data types, I/O, control flow, collections, functions, exceptions, runtime environment. A new exam version PCEP-30-03 is scheduled for 31 Oct 2026; its changes are not stated. ADIVAS covers most listed topics; numeral systems (binary/octal/hex) are not in the ADIVAS syllabus.
- Stack Overflow Developer Survey 2025, https://survey.stackoverflow.co/2025/technology : Python used by 57.9% of respondents, up 7 percentage points from 2024. Page did not state survey date or total sample size (the language question had 31,771 responses). Global, developer self-selected sample, not India-specific.

Not confirmed (page would not open or content unreadable):
- CBSE Class 11/12 Computer Science (083) official curriculum PDF (https://cbseacademic.nic.in/web_material/CurriculumMain26/SrSec/Computer_Science_SrSec_2025-26.pdf): opened but unreadable (compressed); metadata says "2024-25". Search summaries of third-party sites (not official) say Class 11 has 70 theory + 30 practical marks, with "Computational Thinking and Programming-1" worth 45 marks and Python as the language, and 2024-25 periods of about 50 theory + 35 practical for that unit. Not verified against the official document.
- NCERT computing textbook page: connection reset.
- NASSCOM "Software Programmer - Python" (SSC/Q0510, NSQF 4) and "Software Developer Associate" (SSC/Q0511, NSQF 3): known only from search results pointing to third-party uploads; the handbook validity reportedly ended Nov 2025. Not opened.
- WEF Future of Jobs 2025: 403. Kaggle Learn: no usable content. NIELIT Junior Software Developer PDF: certificate error. No India-specific, dated Python demand statistic from a primary body was obtained; blog figures seen in search results are deliberately not quoted.

## 3. Comparison

| Aspect | ADIVAS Python Foundation | References (as stated) |
|---|---|---|
| Total hours | 48 | Only R1 shows module times (about 17 h through loops). Others not stated. NQR job-role: 420 notional hours (different scope) |
| Calendar duration | 8 weeks | R1 2 weeks; R3 10 weeks of material; NPTEL/CMI about 8 weeks (unverified lead); others not stated |
| Hours per week | 6 | R1 10; others not stated |
| Core topics (variables to loops, functions, strings) | Yes | Universal in R1-R5 |
| Lists, dicts, tuples, sets | Yes | R2, R3 (partly), R5, R6 |
| Files and CSV | Yes (text, CSV, JSON in capstone) | R2, R3, R5, R6 |
| Exceptions and modules | Yes | R3, R6, NQR/PCEP |
| Unit testing | Yes (unittest, week 6-7) | R3 only (week 5) |
| Debugging method | Yes, explicit | Not listed as a topic by references |
| Regular expressions | No | R2, R3, R5 |
| OOP / classes | No | R2, R3, R6 |
| Networking / web services / databases | No | R2 |
| Virtual environments / pip | No | R6 (and W3Schools) |
| Git | Yes (basics, final week) | NQR role description mentions Git; no course reference lists it |
| Responsible AI use | Yes | None of the references list it |
| Assessment / project | Weekly checks, vivas, capstone command-line app, README | R1 quizzes and assignments; R3 weekly problem sets and final project; R5 four exercises |

Topics ADIVAS covers that the references do not (in what was stated): systematic debugging method, README writing, Git basics for a beginner, checking AI-generated code, input validation and clear failure messages, a structured five-minute viva.

Topics the references cover that ADIVAS misses: regular expressions (R2, R3, R5); object-oriented programming (R2, R3, R6); virtual environments and pip (R6); working with libraries beyond math/random/datetime (R3 week 4); numeral systems (PCEP list); web services and databases (R2, longer course).

Possibly outdated or worth checking for 2026: nothing in the plan looks outdated (Python 3, VS Code or IDLE, unittest, Git, AI assistant under rules). The syllabus names no specific Python 3 version, no pip/venv, no type hints, no `match` statement and no `pytest`; these are optional at this level. Check PCEP-30-03 objectives after 31 Oct 2026 if the institute maps to it.

## 4. Recommendation

Keep total hours at 48 and the 8-week standard pace. ADIVAS fits more breadth into 48 hours than the one reference with stated hours (R1: about 17 h to loops only) and its scope matches the first seven weeks of CS50P-style programmes (conditionals through file I/O, plus unit tests) while dropping regex and OOP. The risk is not too few hours but density for school learners; the plan should protect lab time and keep regex/OOP for Python Full Stack. Six hours a week for eight weeks is sensible for a part-time cohort because learners need days between sessions to practise. Confidence: medium. Only one reference states hours, the CBSE and NASSCOM material was unreadable or unopened, and no primary demand data was obtained, so this rests on topic-scope comparison and ADIVAS's own plan.

- Pace options: standard 6 h x 8 weeks; intensive 12 h x 4 weeks (adults and college students only, and only with a daily practice slot; school students not advised); weekend 6 h x 8 weeks as two 3-hour Saturday/Sunday sessions, or 12 h x 4 weekends if the institute wants a shorter calendar. Do not compress below 4 weeks: debugging and file skills need time between sessions.
- Add (small, inside existing hours): pip and a virtual environment demo (30 minutes in week 6 or 8); a one-hour regex taster as optional extension; numeral systems (binary, hex) as a short note if PCEP alignment is wanted.
- Move: leave OOP and a full regex unit to Python Full Stack / Data Analytics follow-ons; keep Git in the final week but protect time for the capstone viva.
- Drop: nothing needs dropping; if a week overruns, shorten sets/tuples and the second set of string methods first.

## 5. Unverified

- Any hours, duration or level for NPTEL courses (pages returned empty shells); the 8-week NPTEL/CMI figure is a third-party search summary only.
- Total hours and weekly hours for R2-R6.
- CBSE Class 11/12 official Python syllabus, periods and practical split; NCERT guidance.
- NASSCOM QP SSC/Q0510 and SSC/Q0511 current status and content.
- India-specific, dated Python demand figures; WEF Future of Jobs 2025 numbers.
- Changes in PCEP-30-03.
- Whether the Stack Overflow figure applies to Indian learners or entry-level roles.
