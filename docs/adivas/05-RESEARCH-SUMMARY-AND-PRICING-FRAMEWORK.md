# Research summary and pricing framework (12 October 2026)

Method: five research passes used web search and page fetches on 2026-10-12. Each recorded the exact URL opened, the date, verified facts in its own words, and a "could not verify" list. I spot-checked two claims against the live pages (IndiaMART Madurai Tally listings; IIT Delhi ELL409 grading weights) and both matched. This is **evidence gathering, not approval**: nothing here changes a live fee or curriculum.

| File | Verified | Could not verify |
|---|---|---|
| [academic-programming-ai.md](research/academic-programming-ai.md) | 26 pages from 18 institutions/providers (national platforms, several IITs, IIIT-H, BITS, global universities, industry providers) | 12 items (e.g. NIT Trichy, current NPTEL and IIT Delhi pages) |
| [vendor-and-professional.md](research/vendor-and-professional.md) | 20 official pages (AWS, Microsoft, Google Cloud, Linux Foundation, HashiCorp, Docker, Cisco, CompTIA, Tally Education, GST portal help) | AWS exam guide, Autodesk, NSDC/IT-ITeS SSC, CBIC, ICAI, several CompTIA objective pages |
| [pricing-programming-ai.md](research/pricing-programming-ai.md) | 32 priced data points | Madurai institutes publish almost no fees |
| [pricing-accounting-office-cad.md](research/pricing-accounting-office-cad.md) | 30 priced data points (22 used in statistics) | 14 pages with no published fee |
| [pricing-cloud-network-employability.md](research/pricing-cloud-network-employability.md) | 19 priced data points plus separately labelled stale and vendor-exam rows | similar gaps |

Not covered: BITS/NIT depth beyond what was verified, Autodesk and NSDC sources (blocked), and any subject-specific "top ten" per course. The brief asks for ten sources per course; that is **not** achieved for every course. The strongest coverage is programming/AI and cloud/networking; accounting, CAD and office rely mostly on vendor pages plus market data.

## What the evidence says (read with the confidence ratings in each file)

- **Published fees are scarce in Madurai.** Local institute listings mostly say "call/enquire". The prices that exist are directory listings (for example Tally at 5,000 per course on IndiaMART) and two national online brands that publish a Madurai-titled page but list Chennai/Bangalore branches. Markets look bimodal: franchise and college certificate courses around 2,500 to 8,500; online brand regular prices around 26,000 to 38,000 (heavily discounted); IIT/university-branded executive programmes far higher.
- **Indicative published-fee ranges (regular fees, INR; small samples; not comparable like-for-like):**

| Family | n | Min | Median | Max | Confidence |
|---|---|---|---|---|---|
| Tally / accounting | 8 | 1,299 | 5,000 | 38,000 | Medium |
| MS Office / short office | 4 | 4,000 | 5,950 | 26,000 | Low |
| Diploma / certificate in computer applications | 3 | 3,900 | 6,000 | 8,500 | Low |
| AutoCAD / CAD | 4 | 2,999 | 6,000 | 26,000 | Low |
| Python | 2 | 22,743 | 29,372 | 36,000 | Low |
| Full stack | 5 | 36,000 | 49,000 | 125,000 | Medium |
| Data analytics / data science | 3 each | 36,000 | 70,053 to 75,000 | 150,000 | Low |
| Cloud/DevOps (vendor-prep to PG certificate) | 6 | 11,800 | about 28,000 | 100,000 | Low to Medium |
| Networking/cybersecurity | 7 | 11,800 | 19,999 | 120,000 | Low to Medium |

- **Context only (no recommendation):** ADIVAS's current Cloud & DevOps fee of 34,900 sits inside the observed cloud/DevOps range. There is no evidence here that justifies changing it. Per your instruction it stays at 34,900 until management approves a change.
- **Certification claims:** vendor exams (AWS, Microsoft, Cisco, CompTIA) are taken with the vendor; ADIVAS may describe training that aligns with an exam but must not imply it is a vendor certification. See the section in [vendor-and-professional.md](research/vendor-and-professional.md).

## Pricing framework: what is still needed before any fee is proposed

The brief asks for a proposed standard fee, promotional fee, minimum sustainable fee and fee per instruction hour per course. These **cannot be computed honestly yet** because they need inputs only the institute has, and the market data is too thin to set a number alone. Please supply:

1. Trainer cost per instruction hour (salary or contract), and batch sizes you expect.
2. Classroom, lab and utilities cost per month; software licence costs (per seat) for each course.
3. AI usage budget per student (if the AI tutor is offered) and video/storage budget.
4. Target contribution margin and your affordability ceiling for each audience (school, college, professional).
5. Whether published fees include GST and your registration status.

With those, the model is: minimum sustainable fee = (trainer hours x rate + lab/software/infrastructure share + support + AI cost) / expected seats, divided by (1 - target margin); market ranges above bound it; a person with `fees.propose` enters the result as a **fee proposal**, and a different authorised person approves it in `/admin/fees` (maker-checker, audited). Course prices stay private; only the approved fee schedule and counsellor quotations expose them.

## Curriculum implications flagged by the research (for the academic review, not yet applied)

See sections D to F of [academic-programming-ai.md](research/academic-programming-ai.md): common topic themes, outdated topics to avoid, and emerging competencies, each tied to a verified source. The drafted curricula in `content/courses/` have **not** been revised against these yet; that comparison is the next academic-review task.
