# Benchmark: DCHT / CCHT, Computer Hardware Technology (dcht-ccht, ADV26-007)

- Date: 2026-10-14
- Method: read the ADIVAS plan (content/curriculum-2026/dcht-ccht.json, briefs/dcht-ccht.json, STYLE.md), then opened public pages with a text-only fetcher (WebFetch) and ran web searches. PDFs the fetcher could not read were saved and text-extracted locally. No browser was used.
- Limits: facts marked "(search snippet)" came from a search summary, not a page I read fully. The DGT ICTSM PDF is 74 pages and I read only its duration and scope lines. CompTIA's objective document itself needs a form, so I used only its public certification page. All wording is paraphrased; no fees or prices are included.

## 1. ADIVAS programme as planned

168 hours over 24 weeks, 7 hours a week, Beginner, no hardware experience. Six modules: M1 parts and ESD/electrical safety (23.5 h); M2 motherboard, CPU, RAM, storage, assembly and upgrade (30.2 h); M3 UEFI, boot, OS install, data protection (30.2 h); M4 drivers, peripherals, diagnostics, recovery (30.2 h); M5 IP addressing, cabling, UPS, connectivity (26.9 h); M6 fault finding and job cards (27 h). Weights: labs 25%, knowledge 20%, assignments 25%, capstone 30%. Desktop-focused.

## 2. Reference programmes (only what each page states)

| # | Provider and programme | URL opened | Duration | Hours per week | Total hours | Level | Main topics | Assessment / project |
|---|---|---|---|---|---|---|---|---|
| R1 | ESSCI (Electronics Sector Skills Council), NSQF qualification file: Field Technician Computing and Peripherals, code ELE/Q4601 | https://nqr.gov.in/qualification/file/QFile_Field%20Technician%20-%20Computing%20&%20Peripherals.pdf | not stated | not stated | 510 (theory 150, practical 210, on-the-job 150) | NSQF Level 4 | Customer requirements and issues, desktop install, desktop repair and maintenance, laptop install and repair (each 10 to 30 h of theory), health and safety (30 h), employability skills (60 h), waste segregation and e-waste disposal outcomes | Assessment marks per unit exist; details not read |
| R2 | ESSCI qualification file: IT Hardware Maintenance Executive (V4, ratified May 2025) | https://www.nqr.gov.in/qualification/file/QFile_IT%20Hardware%20Maintenance%20Executive_V4.pdf | not stated | not stated | 570 blended (online theory 180, classroom practical 240, on-the-job 150) | NSQF Level 5 | Module list not read in detail | not read |
| R3 | MSME Technology Centre qualification file: Jr. Technician (Computer Hardware and Network) | https://www.nqr.gov.in/qualification/file/Jr.%20Technician%20%28COMPUTER%20HARDWARE%20&%20NETWORK%29%20QF.pdf | not stated | not stated | 290 (theory 50, practical 180, on-the-job 60) | NSQF Level 3 | Module list not read in detail | not read |
| R4 | DGT Craftsmen Training Scheme: Information and Communication Technology System Maintenance (ITI trade) | https://www.dgt.gov.in/sites/default/files/2024-01/ICTSM_CTS2.0_NSQF-4.pdf | two years | not stated | 2400 plus 300 on-the-job or project | NSQF Level 4; entry 10th pass | Electronics fundamentals, soldering, desktop and laptop assembly, tablet and smart-device repair, networking, network security, server basics | Trade practical and theory exams; details not read |
| R5 | Google / Coursera: Google IT Support Professional Certificate | https://www.coursera.org/professional-certificates/google-it-support | about 3 to 6 months | under 10 | 122 (19 + 22 + 28 + 24 + 23 + 6 as listed) | Beginner | Computer assembly, OS install, networking (TCP/IP, DNS, DHCP), Windows and Linux, administration, security, support skills | Hands-on labs and an applied project; graded detail not stated |
| R6 | CompTIA A+ (vendor-neutral outline, Core 1 exam V15) | https://www.comptia.org/certifications/a | not a course | not stated | not stated | page recommends about 12 months of IT support experience | Core 1 weights: hardware 25%, networking 23%, mobile devices 13%, virtualization and cloud 11%, hardware and network troubleshooting 28% | One of two exams, up to 90 questions, 90 minutes |

Extra context: ITI trades named in a search snippet (not opened): Computer Hardware and Network Maintenance, one year, 10th pass; ITESM, two years. Treat as unverified.

## 3. Standards and market

- NSQF job role: ESSCI Field Technician Computing and Peripherals, NSQF Level 4 (R1). Job described as visiting customers to install, repair and maintain desktops, with some laptop work. The file lists a planned review date of 30 December 2026, so check for a revised version.
- Media sanitisation: NIST SP 800-88 defines Clear, Purge and Destroy. I read the Revision 1 (December 2014) PDF at https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-88r1.pdf. An earlier ADIVAS check found Rev. 1 withdrawn and replaced by Rev. 2; I did not confirm that, so the academic team should confirm the current revision.
- E-waste: the CPCB page at https://cpcb.gov.in/e-waste-management-rules/ opened but only showed menu links. A search snippet says the E-Waste (Management) Rules 2022 took effect 1 April 2023 and moved to registration of producers, refurbishers and recyclers. Not verified from the official text; the course says "under the current rules".
- Skills-demand number: none found from a dated reputable source; none quoted.

## 4. Comparison

| Item | ADIVAS | Government packs (R1 to R3) | ITI trade (R4) | Google IT (R5) |
|---|---|---|---|---|
| Total hours | 168 | 290 to 570, of which 60 to 150 on-the-job | 2400 + 300 | 122 |
| Calendar | 24 weeks | not stated | 2 years | 3 to 6 months |
| Hours a week | 7 | not stated | not stated | under 10 |
| Practical share | 60% lab | about 60% practical in R1 (my arithmetic: 210 of 360 non-OJT) | high | labs, share not stated |
| Assessment | labs, checks, capstone | unit assessments | trade exams | labs, project |

- ADIVAS covers that references mostly do not: structured data wiping and recovery planning, UPS runtime arithmetic, AI used only to explain errors with checking, job cards and customer communication in one thread.
- References cover that ADIVAS lacked: laptop service and battery handling (R1, R4, A+ hardware), mobile and tablet basics (R4, A+ mobile 13%), virtualization (A+ 11%), employability and workplace skills (R1, 60 h), on-the-job placement (R1 to R3).
- Still thin after revision: soldering and electronics basics (R4, a two-year trade scope), server and Active Directory (R5), wireless and security depth (R4, R5), on-the-job work.
- Outdated for 2026: little. Legacy BIOS and IDE-era material is correctly absent; the plan already uses UEFI, NVMe, Secure Boot and TPM.

## 5. Recommendation

- Hours: keep 168 for a Beginner certificate-level programme. It is lighter than the government technician packs, but those include 60 to 150 hours of on-the-job work and a wider employability block. If the institute wants a job-ready technician claim (it should not claim it), lengthen toward about 240 to 290 hours or add supervised work experience. That is the institute's decision.
- Calendar: 24 weeks at 7 h a week is reasonable for college and working learners. For school learners it is fine alongside classes, with a trainer at every lab. Pace options by arithmetic: standard 7 h x 24 weeks; weekend 14 h a week (two 7-hour days) gives 12 weeks; intensive 21 h a week (three 7-hour days) gives 8 weeks. Intensive is risky for hands-on skills that need rest and repetition between labs.
- Topics: added within existing hours (laptop service and battery safety, virtual machines for practice, mobile basics, Clear/Purge/Destroy wiping wording). Consider later: soldering and basic electronics (separate advanced course), server basics (DCHNW sibling covers networking at 192 h).
- Confidence: medium. The hours of the government files are verified but their module detail is partly unread, and market demand figures were not found.

## 6. Unverified

- Detailed unit lists and assessment weights of R2, R3 and R4.
- ITI one-year trade details (search snippet only).
- E-Waste (Management) Rules 2022 text and dates (snippet only).
- NIST SP 800-88 current revision (Rev. 1 text read; Rev. 2 status not confirmed).
- CompTIA A+ Core 2 domains and the full objective document.
- Any job-demand or salary data (none sought).
