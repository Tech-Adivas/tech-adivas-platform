# Benchmark: DCHNW, Diploma in Computer Hardware & Networking (dchnw, ADV26-011)

- Date: 2026-10-14
- Method: read the ADIVAS plan (content/curriculum-2026/dchnw.json, briefs/dchnw.json, STYLE.md, and the format example), then opened public pages with a text-only fetcher (WebFetch) and ran web searches. No browser was used.
- Limits: a text-only fetcher cannot run scripts or read some PDFs. Several pages failed: NIELIT PDFs (TLS certificate error), the ESSCI/NQR qualification PDF and an Arkansas State degree-plan PDF (compressed, unreadable), Cisco Networking Academy course pages (empty shells), the Cisco CCNA exam topics page (opened, but no weightings), the World Economic Forum report digest (403). Facts marked "(search snippet)" came from a search summary, not a page I opened, and must be re-checked. All wording is paraphrased. No fees or prices are included. No software versions are relied on.

## 1. ADIVAS programme as planned

192 hours over 24 weeks, 8 hours a week (3.2 theory, 4.8 lab), Intermediate. Six modules: M1 PC hardware and OS installation (26.9 h); M2 LAN/WLAN devices and cabling (34.6 h); M3 TCP/IP, addressing and services (34.6 h); M4 switching, VLANs, routing, DHCP, Wi-Fi (34.6 h); M5 endpoint hygiene and network security (30.7 h); M6 diagnostic lab and support-ticket capstone (30.6 h). Framework weights: labs 25%, knowledge 20%, assignments 25%, capstone 30%. It is distinct from `dcht-ccht` (hardware only, 168 h): DCHNW adds the whole networking and security half.

## 2. Reference programmes (only what each page states)

| # | Provider and programme | URL opened | Duration | Hours per week | Total hours | Level | Main topics | Assessment / project |
|---|---|---|---|---|---|---|---|---|
| R1 | Google Career Certificates on Coursera: IT Support Professional Certificate (6 courses) | https://www.coursera.org/professional-certificates/google-it-support | 3 to 6 months (page: 3 months at 10 h/week; under 6 months part-time) | 10 | Course hours listed 19 + 22 + 28 + 24 + 23 + 6 = 122 (my sum); excluding the job-search course, 116 (my sum) | Beginner | Computer assembly, OS installation, binary, networking models, TCP/IP, DNS, DHCP, Windows and Linux, command line, system administration, security, troubleshooting | Hands-on labs and an applied learning project; no other graded assessment described |
| R2 | NIELIT: Certified PC Hardware and Networking Assistant (Kohima centre brochure) | https://nielit.gov.in/sites/default/files/Kohima/38%20Certified%20PC%20Hardware%20%26%20Networking%20Assistant.pdf (did not open: TLS error) | not stated (search snippet) | not stated | 390 (search snippet: 120 theory, 180 practical, 60 on-the-job, 30 employability) | not stated | Peripherals, display, storage, PC organisation (search snippet) | not stated |
| R3 | NIELIT: Certificate in PC Hardware & Networking and related diploma (80 h and 200 h options) | https://nielit.gov.in/sites/default/files/headquarter/education/pdf/160513_PCHardware_Networking.pdf (did not open: TLS error) | not stated | not stated | 80 and 200 (search snippet) | not stated | Hardware install, troubleshooting, software install, basic networking (search snippet) | not stated |
| R4 | ESSCI (Electronics Sector Skills Council) NSQF qualification: Field Technician, Computing and Peripherals, NSQF level 4 | https://nqr.gov.in/qualifications/2251 (opened) | not stated | not stated | 510 notional hours: theory 126, practical 174, employability 60, on-the-job 150 (stated) | NSQF 4; 12th pass with no experience, or 10th pass plus 2 years' experience | Customer requirements, desktop install, desktop repair, laptop install and repair, workplace safety, employability; no networking module | Not stated on the page |
| R5 | Dallas College: Networking Associate Certificate | https://www.dallascollege.edu/gps/2024/networking-associate-certificate/ (opened) | two semesters | not stated | minimum 18 semester credit hours (contact hours not stated) | Certificate, assumes basic PC and OS knowledge | Introduction to networks, switching/routing/wireless, enterprise networking, security and automation (Cisco-style courses), information security fundamentals, Python, Linux | Not stated |
| R6 | Arkansas State University Beebe: Technical Certificate Computer Networking (search snippet only; PDF unreadable) | https://files.asun.edu/degreeplans/202627/TC_Computer_Networking_Technology.pdf (opened, unreadable) | not stated | not stated | 33 credit hours (search snippet) | not stated | Intro networking, switching/routing/wireless, LAN administration, PC repair, network security (search snippet) | not stated |
| R7 | Cisco CCNA exam topic outline (objectives only) | https://www.cisco.com/site/us/en/learn/training-certifications/exams/ccna.html (opened) | exam is 120 minutes | not applicable | not applicable | Associate | Network fundamentals, network access, IP connectivity, IP services, security fundamentals, automation and programmability (weightings not on the page) | Exam |

Cisco Networking Academy course pages (Networking Essentials, Networking Basics) opened but returned only a title, so I record no hours or topics for them. The Linux Foundation learning paths were not opened.

## 3. Standards and market

Standards and skill outlines
- CompTIA A+ Core 1 outline (vendor-neutral, opened https://www.comptia.org/certifications/a): hardware and network troubleshooting 28%, hardware 25%, networking 23%, mobile devices 13%, virtualization and cloud computing 11%. It names tools such as multimeters, cable testers, loopback plugs and Wi-Fi analysers, and SOHO networking with IP addressing and VPNs.
- CompTIA Network+ outline (opened https://www.comptia.org/certifications/network): networking concepts 23%, implementation 20%, operations 19%, security 14%, troubleshooting 24%; recommended experience A+ plus 9 to 12 months. Operations (monitoring, documentation, high availability) and troubleshooting carry more weight than ADIVAS currently gives them.
- Cisco CCNA topic names (R7): adds IP services and a short automation domain.
- India NSQF: ESSCI Field Technician, Computing and Peripherals (R4). It confirms hardware, safety and customer handling are the entry-level skill set, with 510 notional hours including 150 on the job. No networking-focused qualification pack was opened; an IT-ITeS or NIELIT networking qualification could exist and was not verified.
- Security habits: CISA Secure Our World (https://www.cisa.gov/secure-our-world, opened) names four behaviours: recognise and report phishing, strong passwords with a password manager, multifactor authentication, prompt software updates. It does not mention backups. CISA best-practices page (https://www.cisa.gov/topics/cybersecurity-best-practices, opened) repeats these and advises a tailored cybersecurity plan. NIST small-business hub (https://www.nist.gov/itl/smallbusinesscyber, opened) is a link hub with topics including phishing, ransomware, MFA, securing devices and network connections, and responding to an incident.

Market: no dated skills-demand figure was confirmed. The World Economic Forum Future of Jobs digest returned HTTP 403. I make no demand claim.

## 4. Comparison

| Dimension | ADIVAS | References |
|---|---|---|
| Total hours | 192 | R1 about 116 to 122 (self-paced estimates, includes OS, sysadmin, security); R4 510 notional including 150 on-the-job and 60 employability, hardware only; NIELIT 80 / 200 / 390 (snippets); college certificates 18 to 33 credits (not comparable to clock hours). ADIVAS sits above self-paced courses and well below the 510-hour hardware-only qualification, which counts on-the-job time. |
| Calendar | 24 weeks | R1 3 to 6 months (about 13 to 26 weeks); college certificates two semesters. Comparable. |
| Hours per week | 8 | R1 10. Slightly lighter. |
| Topics | Hardware, OS install, cabling, addressing, subnetting, DHCP/DNS/NAT, VLANs, static routes, Wi-Fi, hardening, ticketed troubleshooting | R1 and A+/Network+ also teach Windows and Linux command line, virtualization and cloud, mobile and printer support, IPv6, monitoring and logging, VPN, automation. CCNA adds IP services and automation. |
| Assessment / project | 30% capstone, tickets, viva, observed timed tasks | Mostly labs and exams; ADIVAS's observed practical is stronger on authenticity. |

Topics ADIVAS covers that references do not (in what I opened): Wireshark frame reading from week 7, crimping with tester practice, a signed-scope rule for every scan, ticket-writing and handover notes, checked use of an AI assistant for explaining errors.

Topics references cover that ADIVAS missed (before this revision): IPv6 overview, virtualization (virtual machines), printer and mobile-device faults, power protection and multimeter or PSU-tester checks, logging and monitoring (syslog, SNMP idea), PoE, scripting a repeated test, remote access risks. Linux command-line fluency and server roles are in Linux Administration and Cyber Security courses at ADIVAS, so not added here.

Outdated or at risk for 2026: WEP and WPS are correctly flagged as weak. Teaching crossover cables as a routine need is dated (auto-sensing ports); the plan keeps it as history. IPv4-only teaching is incomplete for the near future.

## 5. Recommendation

- Hours: keep 192. The evidence supports it: it exceeds the roughly 120-hour self-paced IT support path and the 80 to 200-hour NIELIT options (snippets) because it combines hardware and networking with supervised labs, and it is far below the 510-hour qualification only because that counts on-the-job hours. Lengthening is not justified by the references. Shortening would cut lab time that carries the 30% capstone.
- Calendar: 24 weeks at 8 h is reasonable for college and working learners; for school learners it needs weekend sessions or holidays. Intensive (my arithmetic): about 16 h a week gives 12 weeks; 24 h a week gives 8 weeks, suitable only for full-time college or professional batches. Weekend (about 8 h per weekend day, two days) is about 12 weeks; one weekend day only keeps 24 weeks.
- Add inside existing hours (applied in the overlay): IPv6 overview, virtual machines, PoE and Wi-Fi analyser use, logging and monitoring idea, printer and mobile faults, UPS and tool-based power checks, and a small ping-sweep script for the lab range.
- Move: consider placing a short security-habits slot (MFA, phishing) earlier, in week 4, because CISA treats these as the basics; the weekly checkpoint already covers them in week 19. Not applied.
- Drop or shrink: nothing; shorten fibre overview if time is tight.
- Do not add: server roles, Active Directory, cloud administration, penetration testing (they belong to other ADIVAS courses and to authorised-lab-only rules).
- Confidence: medium. Reasons: only a few comparable pages opened; NIELIT and NQR networking documents did not open; no dated demand data; hours across providers are not measured the same way.

## 6. Unverified

- All NIELIT figures (80, 200, 390 hours) are search snippets; pages failed with a TLS error.
- Arkansas State credit hours (33) are a search snippet; the degree-plan PDF was unreadable.
- CCNA exam topic weightings were not on the page.
- Cisco Networking Academy and Linux Foundation course hours and outlines were not opened.
- Whether an NSQF networking qualification pack exists and its hours.
- Any skills-demand statistic for India for 2026.
- Whether the A+ and Network+ outlines will change; the fetcher showed outline versions as stated on the pages today.
