# Is ADIVAS teaching the right curriculum? Market validation

Audit date: 2026-10-21. Three steps, as requested: (1) local job-board audit, (2) employer feedback loop, (3) project-first outcome check.

## Read this first: what could and could not be verified
- **Step 3 is fully done** from the course data (all 68 courses, 385 modules, 1,278 weeks).
- **Step 1 is partly done.** Indeed blocks automated reading (HTTP 403) and LinkedIn shows only titles without sign-in; Naukri could not be reached. The evidence below comes from search-result snippets and listing counts on Indeed, LinkedIn, Apna and foundit, about 25 Madurai listings in all. That is enough to show the pattern but **not enough to treat the percentages as facts**. `scripts/job-skills-count.mjs` is the tool that turns 20 to 40 real job descriptions per role, pasted in by a person who can see them, into a ranked skills list checked against the syllabus.
- **Step 2 cannot be done by software.** It needs conversations with employers. A ready-to-use kit is in section 4.
- Nothing in any course was changed. Tally Prime + GST, Business Accounting, Computer Basics and Data Analytics & Power BI are protected courses, and statutory topics (GST, TDS) must be written or checked by a qualified accountant. This document proposes; the academic head decides.

## 1. Step 1: what Madurai employers ask for (evidence from listings)
| Role family | What the listings show | Skills named |
|---|---|---|
| **Junior accountant / accounts assistant** | Indeed shows 75 "Tally, GST" vacancies and 25 junior-accountant fresher vacancies in Madurai. Fresher-friendly listings: ACN Motors (Assistant Accountant, ₹20,000 to 30,000 a month), Jayavillas Pooja Products (Tally Accountant, ₹25,000, B.Com or M.Com), Shree SivaBalaaji Steels (Accounts Assistant), Saravanan and Associates (Junior Accountant, GST, ₹15,000, bookkeeping for up to 50 clients), Murali Agency (data-entry Tally accountant, ₹12,000 to 15,000). | "Good **Tally Prime** and basic **GST** knowledge", Tally Prime bookkeeping for many clients, **GST** work in an accountants' office, **MS Excel**, data entry. Typical pay ₹12,000 to 25,000. |
| **Fresher developer** | Indeed Madurai pages show 25 Python, 25 Python Developer, **200 "PHP Developer, Fresher"** and 24 "Java, Developer Fresher" vacancies; LinkedIn shows Python/Django roles that are mostly senior, PHP roles in Theni and Karaikudi, "Full Stack Developers" at AskEVA. Entry roles exist as trainee or training-then-job offers (Ovidtech, notasco, Elite Met intern, 10decoders AI developer). | Python frameworks (**Django, Flask**), front-end familiarity, **PHP**, Java, full stack, AI/GenAI for senior roles. |
| **Data analyst** | Few Madurai roles: Indeed shows 21 data analysis, 50 "Power BI, SQL" and 15 "SQL Server, SSIS, MSBI, Power BI" postings, and most ask for experience. Entry roles cluster in Chennai, Bengaluru and remote work. Local training firms hire "software trainee" and faculty. | **SQL**, **Power BI**, Tableau, Excel. |
| **IT support / hardware / networking** | Indeed Madurai: about 18 hardware, 18 to 25 networking and 11 network-engineer postings. Apna (Madurai Main) lists Field Engineer, IT Support Executive, Computer Hardware Technician and Field Installation Engineer roles at ISPs and telecom firms (Skylink Fibernet, Airtel and others) at ₹18,000 to 35,000; technical-support and networking internships appear locally. | Hardware installation and **troubleshooting**, **networking**, printers and desktop support, field installation. |

Listing counts are indicative (page headings captured on different dates, some old). Verify with the job boards directly using the tool in section 6.

## 2. Does the syllabus contain the words employers use? (`node scripts/curriculum-terms.mjs`)
| Area | Covered | Gaps |
|---|---|---|
| Accounting and GST | GST, GSTR-1, GSTR-3B, GST portal, e-way bill, e-invoice, TDS, bank reconciliation, inventory, payroll, Excel, vouchers and ledgers are all taught **somewhere** (Business Accounting 18 weeks, DAS, DOAS) | **The flagship 8-week Tally Prime + GST course does not mention GST portal filing, e-way bill, e-invoice or TDS** (it covers GST in TallyPrime, GST invoices, mismatches, inventory, reconciliation). Income tax / MSME appear nowhere. |
| Programming and web | Python, Django, Flask, FastAPI, REST APIs, SQL, MySQL, Postgres, Git, GitHub, React, Node, JavaScript, Java, Spring Boot, Hibernate, MongoDB, Docker, unit tests | **PHP and Laravel are not taught.** Developer courses do not mention interviews (covered by the separate "Software Job Readiness & Interview Training" course). |
| Data | SQL, Power BI, DAX, Power Query, Excel, pivots, Python, pandas, dashboards, statistics, KPIs | Tableau and ETL not mentioned. |
| Hardware, networking, support | hardware, assembly, troubleshooting, BIOS, OS installation, router, switch, TCP/IP, subnetting, LAN, Wi-Fi, printers, fibre, crimping and cabling, firewall, tickets | CCTV, CCNA, help-desk and remote-support tools, Active Directory not mentioned. |
| Cyber security and cloud | vulnerability, OWASP, SOC, Wireshark, Nmap, incident response, AWS, Docker, Kubernetes, CI/CD, Terraform, Linux | The words "ethical hacking" and "penetration testing" (the phrases people search for), Kali, SIEM, ISO 27001, Azure. |
| Office, design, general | Excel, PowerPoint, Outlook, typing, mail merge, AutoCAD, layers, Photoshop, CorelDraw, Canva, communication, resume, interview, UPI, digital payments | Illustrator. |

Some "missing" terms are only wording: the syllabus writes **TallyPrime** (one word) while people search and employers write **Tally Prime**, and uses British spellings (visualisation) where job ads use American ones.

## 3. Recommendations (nothing applied; each needs a decision)
1. **Tally Prime + GST (highest value).** Decide how the 8-week flagship meets what accountants' offices ask for: either (a) add GST portal filing (GSTR-1 and GSTR-3B preparation from Tally data), e-way bill and e-invoice basics, and TDS basics as topics with a simulated filing as the Module 3 output, or (b) state clearly on the course page that these are taught in Business Accounting (18 weeks) and route learners there. Changes to this protected course must be drafted by a trainer who is a qualified accountant and approved through the content studio (the course file already notes "verify statutory examples before each batch"). I will not invent statutory content.
2. **PHP.** On the listing counts PHP is the most common fresher developer requirement in Madurai, and ADIVAS has no PHP course. Decide whether to add "PHP, MySQL and Laravel" or to accept that the local market for it is served elsewhere. Confirm with 30 real listings (section 6) before building a course.
3. **Hardware and support:** ask local ISPs and support firms whether CCTV, Active Directory and help-desk tools are expected of freshers; add only what they confirm.
4. **Cyber security:** if the course teaches penetration testing in a lab, say so in the course copy using the market words "ethical hacking" and "penetration testing" (also what students search for).
5. **Wording alignment** (low risk): use "Tally Prime" in learner-facing text, add "Tableau" to the comparison note on Power BI courses only if it is actually covered.
6. **Cross-link** programming courses to the interview-training course on their pages.

## 4. Step 2: employer feedback kit (3 to 5 local employers)
**Who:** one accounts firm or CA office, one retailer or trader, one IT or software services company, one ISP or computer-support firm, one small manufacturer. The Placements module already holds employer records; start with them, then with learners' own employers.
**Ask (15 minutes, same questions for everyone; write the answer word for word):**
1. What is the #1 mistake fresh candidates make in interviews?
2. What is the one thing a fresher cannot do on day one that surprises you?
3. Which software, tools or tasks must a fresher already know? (do not prompt with our list)
4. What would make you shortlist a fresher without experience?
5. What do you pay a fresher, and what would you pay if they had that skill?
6. Would you look at a portfolio project, a certificate, or a short practical test? Which matters most?
7. Would you take two interns for a month from a course?
8. What do you wish the training institutes taught?
**Record in a sheet:** date, employer, role, person (name optional), question number, exact answer, which course it affects. **Use:** group answers by theme; anything named by two or more employers becomes a module highlight or a lab, proposed through the content studio; anything named once goes on a watch list. Thank them, and ask permission to list them as hiring partners.
**Outreach text:** "We run a computer training centre in Anna Nagar. We are updating our courses and would value 15 minutes of your view on what freshers need to be useful from the first week. In return we would be glad to share our learner projects for your review."

## 5. Step 3: does every module end in something tangible? (`node scripts/curriculum-outputs-audit.mjs`)
**Yes, with one display gap that is now fixed.**
- All 1,278 weekly plans have a deliverable; all 68 courses have a portfolio project, tools and career outcomes; every module's last week ends in a specific output. A first automated pass flagged 110 weeks as vague, but those were false alarms of the checker; a strict check (under 25 characters, or "notes/summary/reflection") finds **one** (a "summary sheet" which is a spreadsheet).
- Example, Tally Prime + GST: Module 1 ends with "a company with ledgers, opening balances and a backup file"; Module 3 with "stock summary, movement report and a physical verification sheet"; Module 4 with "trial balance, profit-and-loss and balance-sheet reports, reconciliations, correction log, backup and restored-company evidence, plus a one-page owner summary".
- **The gap:** public course pages showed each module's objective but not what the learner has made by its end (the weekly plan, including deliverables, is private to learners). Each public module now carries a line **"You finish with: …"** taken from its last week's deliverable (first sentence only; the weekly plan stays private). A test checks all 385 modules.
- The Tally flagship's project is "Month-End Books for a Retail Trader" (a Madurai stationery trader's month of documents with deliberate errors): strong and concrete. Your example, "file a simulated monthly GST return", would be new content under recommendation 1.

## 6. Tools
- `node scripts/curriculum-terms.mjs [area]` checks the market terms in `scripts/market-terms.mjs` against every course.
- `node scripts/job-skills-count.mjs jobs.txt "Accounting"`: paste 20 to 40 real descriptions for one role, separated by lines of `---`, and it ranks the skills and shows which are in no syllabus. Add any term the tool lacks to `scripts/market-terms.mjs`. Do one role at a time and keep the date and source with the file.
- `node scripts/curriculum-outputs-audit.mjs` re-checks deliverables after any content change.
