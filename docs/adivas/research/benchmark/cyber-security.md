# Benchmark: Cyber Security (cyber-security), ADIVAS 2026

- Date: 2026-10-14
- Programme: Cyber Security, ADV26-045, published 192 hours, 16 weeks, 12 hours a week, Intermediate.
- Method: read the new plan (content/curriculum-2026/cyber-security.json), brief and STYLE.md; then opened public pages with a text-only fetcher (WebFetch) and ran web searches. No browser, no JavaScript rendering.
- Limits: the fetcher summarises pages with a small model, so figures are what that summary returned, not a verbatim read. NIELIT and NQR PDF pages failed certificate checks or came back as binary, so those NIELIT figures come from a search-result summary only and are marked "search snippet, page not opened". No fees or prices are recorded. Provider text is paraphrased, not copied.

## 1. Reference providers

| # | Provider and programme | URL actually opened | Stated duration | Hours per week / total | Level | Main topics | Assessment or project |
|---|---|---|---|---|---|---|---|
| 1 | Google via Coursera, Cybersecurity Professional Certificate | https://www.coursera.org/professional-certificates/google-cybersecurity | "6 months at 7 hours a week" (also "under 10 hours per week") | 7 h/wk stated; 170 hours of instruction stated | Beginner | Fundamentals, risks and threats, network security and hardening, Linux, SQL, Python, SIEM and intrusion detection tools, incident response, threat modelling, cryptography, job prep with AI skills | Applied learning project, labs, many practice assessments, portfolio activities. Page is inconsistent on course count (8 vs 9) |
| 2 | IBM via Coursera, Cybersecurity Analyst Professional Certificate | https://www.coursera.org/professional-certificates/ibm-cybersecurity-analyst | "4 months at 10 hours a week" (other places say 4-6 and 4-8 months) | 10 h/wk stated; about 175 h is my sum of listed course hours (not a stated total) | Beginner | Essentials, tools and attacks, operating systems, networks, databases, architecture, compliance frameworks, penetration testing, threat hunting, cryptography, incident response and forensics, generative AI for security careers | Labs, case studies, breach-investigation project, assessment aligned to CompTIA Security+ and CySA+ (exam fee not included). Page inconsistent on course count (14 vs 8) |
| 3 | NUS School of Computing via Emeritus, Certificate in Cybersecurity (listing on Careers360) | https://www.careers360.com/university/national-university-of-singapore-queenstown/cybersecurity-certification-course | 3 months | 6-8 h/wk stated; total not stated (about 72-104 h by arithmetic, not stated) | Listed "Advanced", for technical IT staff | 12 modules: ciphers, authentication and MFA, public key systems and PKI, protocol, network, web and system security, access control, malware and mitigation, cloud, mobile, IoT trends | Graded assignments, case studies, live seminars; no capstone mentioned. Third-party listing, not the university page |
| 4 | NASSCOM Sector Skill Council, Information Security Analyst qualification, NSQF Level 6 (National Qualifications Register) | https://www.nqr.gov.in/qualifications/14751 | not stated as calendar time | 570 notional hours: 156 theory, 234 practical, 60 employability skills, 120 mandatory on-the-job training; per-week not stated | NSQF 6 | Cybersecurity infrastructure (150 h), compliance reporting (60 h), policy and standards compliance (120 h), monitoring security measures (120 h), stakeholder collaboration (30 h), test reporting and improvements (30 h) | Assessment method not described on the page; approved 25 Aug 2022, valid to 7 Oct 2028 |
| 5 | NIELIT Calicut, Junior Cyber Security Associate (NSQF 4) | Not opened (certificate error). Source: search snippet of https://www.nielit.gov.in/calicut/sites/default/files/course/OnlineJCS.pdf | 3 months per snippet | 450 hours total per snippet: 330 technical, 60 employability, 60 project; per-week not stated | NSQF 4 | Networking and OS fundamentals, security fundamentals, cryptography with ethical hacking, network security | Project (60 h). Prospectus dated April 2024 per snippet |
| 6 | NIELIT Calicut, Cyber Security Associate (NSQF 4.5) | Not opened (certificate error). Source: search snippet of https://www.nielit.gov.in/calicut/sites/default/files/course/OnlineCSA.pdf | 3.5 months per snippet | 540 hours total per snippet: 390 technical, 60 employability, 90 OJT/project | NSQF 4.5 | Adds vulnerability assessment and penetration testing (90 h) and cyber forensics (60 h) to the above | OJT or project (90 h) |
| 7 | NIELIT Delhi, Cyber Security Basic Literacy | Not opened (certificate error). Source: search snippet of nielit.gov.in short-term-course PDF | not stated | 40 hours per snippet | Entry (12th pass with basic computing) | Network introduction, threats, general security concepts, safe internet use | not stated |
| 8 | NPTEL (IIT-run), Cyber Security and Privacy | Not opened; search snippet via https://elearn.nptel.ac.in/?p=62038 | 12 weeks (Jul-Oct 2024 and 2025 sessions per a college list) | not stated | not stated | not stated | not stated |
| 9 | ISC2, Certified in Cybersecurity (entry-level exam) | https://www.isc2.org/landing/1mcc | not stated | not stated | Entry, no work experience required | Page says only "foundational concepts" | Proctored exam; course not required to sit it |

Counted as the reference set: rows 1 to 4 fully opened, 5 to 6 reported from snippets, 9 opened but thin. Rows 7 and 8 are context only.

## 2. Standards and market

- NIST NICE Workforce Framework for Cybersecurity: the Current Versions page (https://www.nist.gov/itl/applied-cybersecurity/nice/nice-framework-resource-center/nice-framework-current-versions) lists components version 2.2.0 dated 28 April 2025. It gives no counts of roles or categories. A search summary said 5 categories and 42 work roles from a third party (Infosec Institute); treat as unverified. A separate search copy of NIST showed a conflicting 2.1.0 / December 2025 listing, so recheck live.
- NIST Cybersecurity Framework: CSF 2.0 is the current version on https://www.nist.gov/cyberframework (page marks a two-year anniversary on 24 February 2026, implying a 2024 release; release date itself not stated). The ADIVAS plan maps audit work to CSF 2.0 functions in M6, which is consistent.
- OWASP Top 10:2025 (https://top10.owasp.org/2025) lists: Broken Access Control; Security Misconfiguration; Software Supply Chain Failures; Cryptographic Failures; Injection; Insecure Design; Authentication Failures; Software or Data Integrity Failures; Security Logging and Alerting Failures; Mishandling of Exceptional Conditions. ADIVAS M3 teaches OWASP "at awareness level"; confirm the plan says 2025 and not 2021 categories.
- Indian sector skills: NASSCOM qualification above (https://www.nqr.gov.in/qualifications/14751). A search also listed a Foundations of Cybersecurity pack at NSQF 4.5 with 45 hours (25 theory, 20 practical) at https://www.nqr.gov.in/qualification/file/QualificationFile_Foundation%20of%20Cybersecurity.pdf; I did not open it, so treat as unverified.
- Skills demand: ISC2 2025 Cybersecurity Workforce Study, published 4 December 2025 (https://www.isc2.org/Insights/2025/12/2025-ISC2-Cybersecurity-Workforce-Study), respondents n=16,029 per a press report. It states 95% report at least one skills need; 59% critical or significant needs; top needs AI 41%, cloud security 36%, risk assessment 29%, application security 28%, security engineering and governance/risk/compliance 27% each; 40% experienced AI-optimised social engineering in the past year; 73% expect AI to create need for more specialised skills. The sample is self-selected professionals, mostly outside India, so use as direction not as a hiring forecast for Madurai.
- Certification direction: CompTIA says Security+ V8 is expected around 17 November 2026 with more coverage of AI-related risks, security operations and modern environments (https://www.comptia.org/certifications/security). Domain weights were not on the page.

## 3. Comparison

| Dimension | ADIVAS (plan) | Google/Coursera | IBM/Coursera | NUS/Emeritus | NASSCOM IS Analyst (L6) | NIELIT JCSA / CSA (snippets) |
|---|---|---|---|---|---|---|
| Total hours | 192 | 170 instruction | about 175 (summed) | not stated (6-8 h/wk x 3 months) | 570 notional | 450 / 540 |
| Calendar | 16 weeks (about 3.7 months) | 6 months | 4 months | 3 months | not stated | 3 / 3.5 months |
| Hours per week | 12 | 7 (self-paced) | 10 (self-paced) | 6-8 | not stated | not stated (implies high, e.g. 450 h over 3 months) |
| Level | Intermediate | Beginner | Beginner | Advanced label | NSQF 6 | NSQF 4 / 4.5 |
| Practical share | 60% lab hours (labs about 7.2 of each 12 h) | labs and projects, share not stated | labs and projects, share not stated | graded assignments, case studies | 234 of 390 technical hours practical (60%) | not stated |
| Capstone / project | Authorised defensive audit report and remediation playbook (30% of grade) | Applied learning project, portfolio | Breach investigation project | none mentioned | 120 h OJT | 60 / 90 h project or OJT |
| Topic breadth | Networking, Linux admin and logs, threat modelling, authorised testing, incident response, hardening, audit and report | Adds Python, SQL, SIEM/IDS, cryptography | Adds databases, compliance, cryptography, forensics, pen testing, GenAI | Adds cryptography, PKI, web, cloud, mobile, IoT | Adds compliance and policy, monitoring, stakeholder reporting | Adds cryptography, ethical hacking, forensics (CSA) |

Observation: 192 hours sits at the Google and IBM instruction total (170 to about 175) and well below Indian skill-council and NIELIT job-role qualifications (450 to 570), which include employability skills and on-the-job training. ADIVAS is shorter in calendar time than the self-paced global certificates but denser per week.

### Covered by ADIVAS, not (clearly) in the references
- Written scope, authorisation and stop conditions as a graded skill (M4), with a signed lab-rules sheet. References mention ethics or pen testing but I did not see this as an assessed unit.
- Host hardening workflow with before/after Lynis scores, fail2ban and SSH key login as hands-on evidence.
- Segmentation plus a backup restore test (3-2-1) and a staged incident timeline.
- Phishing review sheet on synthetic messages.
(Caveat: references were compared at topic-title level only.)

### In the references but missing or thin in ADIVAS
- Cryptography beyond password hashing (encryption, public key, PKI, TLS): in NUS, Google, IBM, NIELIT.
- Scripting and data skills (Python, SQL): Google. Databases and their vulnerabilities: IBM.
- SIEM and intrusion detection tools (Chronicle, Splunk, Suricata named by Google): ADIVAS reads logs on one host only.
- Compliance, policy and governance frameworks, reporting to stakeholders: NASSCOM and IBM. ADIVAS touches CSF 2.0 mapping in M6 only.
- Digital forensics beyond chain-of-custody basics: IBM, NIELIT CSA.
- Malware basics and mobile, IoT and cloud security: NUS.
- Career or job-readiness module: Google, IBM, NASSCOM and NIELIT (employability 60 h).

### Possibly outdated or missing for 2026 and near future
- Cloud and identity security: cloud security and IAM are top-cited needs in ISC2 2025 (36% cloud; IAM 35% among cloud-focused). ADIVAS has no cloud unit and no identity provider, SSO or role-based access content beyond Linux sudo and MFA habits.
- AI-related threats: AI-optimised social engineering (40% experienced per ISC2) and attacks on AI systems. ADIVAS names none in unit titles.
- Secure development: OWASP is awareness-only; no dependency or software supply chain checks, though OWASP 2025 ranks Software Supply Chain Failures third.
- Logging and alerting: OWASP 2025 has a dedicated category; ADIVAS covers logs per host but not alerting or central collection.
- Legal and ethical boundaries: ADIVAS has legal basics in Unit 1.2 and responsible disclosure in 4.7. Whether India's IT Act and data-protection law are named in the plan is not visible from unit titles; confirm.
- Zero trust and quantum: fell in ISC2 priority this year, so do not add.

## 4. Recommendation

Keep the total at 192 hours; do not lengthen or shorten it. It matches the global entry-level certificates, and the practical-heavy design (about 60% lab, a 30% capstone) is a strength; the longer Indian programmes reach 450 to 570 hours only by adding employability and on-the-job placement, which ADIVAS can offer as an optional extension rather than inflating this course. Sixteen weeks at 12 hours is reasonable for the standard pace but is heavy for school and working learners, and the references mostly run 6 to 10 hours a week. The topic mix is sound for a defensive, authorised-testing course, but it needs targeted refreshes to stay current: move content within the existing hours rather than adding any.

- Pace: standard 12 h/wk = 16 weeks. Intensive at about 24 h/wk = 8 weeks (only for college and professional learners with prior Linux or networking; labs are the risk). Weekend at about 6 h/wk = 32 weeks, or 8 h/wk = 24 weeks; 6 to 8 h/wk matches the NUS and Google rates. Hours stay 192 in every case.
- Add (inside existing units): one unit on identity and access (SSO, MFA types, roles) and cloud shared-responsibility basics, with a safe free-tier or simulated lab; one session on AI-assisted phishing and prompt-injection awareness plus verified use of AI assistants; supply-chain and dependency awareness within the OWASP 2025 review; basic TLS and encryption concepts.
- Move: bring Unit 3.4 passwords and MFA earlier (week 3 to 4) so identity runs through the Linux module; add central log collection and a simple alert rule to M2 or M5 (for example a free SIEM-style tool) instead of single-host reading only.
- Drop or shrink: reduce scanner-report reading time in M4 (Unit 4.4) and keep one manually confirmed finding; trim VLAN theory in Unit 5.5 to the concept.
- Add an India-specific legal note (IT Act and data-protection law) in Unit 1.2, after the legal references are verified.
- Optional extension (not in the 192 hours): a job-readiness and internship block, as NASSCOM and NIELIT include.
- Confidence: medium. High on the total hours (two fully opened global references agree within about 20 hours) and on the topic gaps (ISC2 and OWASP pages opened). Low on Indian job-role comparisons because the NIELIT pages did not open and per-week pacing is not stated by any Indian source; medium on pace options, which are my arithmetic, not stated by providers.

## 5. Unverified

- NIELIT figures (450, 540, 40 hours; 3 and 3.5 months): from a search snippet; pages failed certificate checks, and the prospectuses are dated April 2024.
- NICE: number of work roles and categories (5 and 42 came from a third party); conflicting version listings between cached copies.
- The NASSCOM Foundations of Cybersecurity 45-hour pack and Security Analyst, SOC Analyst and Application Security Analyst packs: hours not seen.
- NASSCOM assessment method: not on the opened page.
- CERT-In training and the ISEA programme: not found or opened; no CERT-In programme is in this benchmark.
- NPTEL course details (IIT, syllabus, assessment, hours per week): not opened.
- ISC2 CC exam domains, length and course duration: not stated on the page.
- CompTIA Security+ domain weights and the V8 launch date confirmation: only a forward-looking statement on the page.
- IBM total hours (sum of listed course hours) and NUS total hours (arithmetic from 6-8 h/wk x 3 months): not stated totals.
- University certificates: no opened page with stated hours; Stanford, Purdue and Adelaide results were partial or outdated and are excluded.
- ISC2 AI and cloud percentages are from the ISC2 page via the fetcher summary; the full report PDF was not read.
- Job-market data for Tamil Nadu or India: no dated source found.
- Whether the ADIVAS plan names OWASP 2025 versus 2021 categories, or India-specific laws: not checked in the weekly text.
