# Benchmark: ADIVAS Cloud & DevOps (cloud-devops) against 2026 references

- **Date:** 2026-10-14
- **Programme under review:** Cloud & DevOps, 288 hours, 24 weeks, 12 hours a week, Advanced (ADV26-051). Plan read from `content/curriculum-2026/cloud-devops.json` and `briefs/cloud-devops.json`.
- **Method:** web search plus a text-only page fetcher (WebFetch). No browser, so scripts, tabs and accordions on provider pages may have hidden detail. Two government PDFs were compressed; I decoded their text streams by script and read the hour tables from that, so treat those two figures as machine-extracted (see Unverified).
- **Rules followed:** facts are paraphrased; no syllabus text, branding or marketing copy is reproduced; no fees or prices are recorded. A figure appears only with the URL I opened and its date. "Not stated" means the page I opened did not say.
- **Important caution on comparing hours:** most reference hours are learner-time on self-paced online courses; the national qualification files count trainer-led training hours including on-the-job training (OJT). ADIVAS hours are scheduled contact hours. These are not the same unit.

## 1. Reference programmes

| # | Provider | Programme | URL opened | Stated duration | Hours/week | Total hours | Level | Main topics | Assessment / project |
|---|---|---|---|---|---|---|---|---|---|
| R1 | IBM on Coursera | DevOps and Software Engineering Professional Certificate (15 courses) | https://www.coursera.org/professional-certificates/devops-and-software-engineering | 6 months | 10 | Not stated as a total; the 15 listed course hours add to 235 (my sum) | Beginner | DevOps culture, Agile, cloud basics, Git/GitHub, Linux and Bash, Python and Flask, containers (Docker, Kubernetes, OpenShift), microservices and serverless, test/behaviour-driven development, CI/CD (Terraform, Jenkins, GitHub Actions), application security, monitoring (Prometheus, Grafana) | Applied portfolio plus a 20-hour DevOps capstone |
| R2 | Google Cloud Training on Coursera | Preparing for Google Cloud Certification: Cloud DevOps Engineer Professional Certificate (5 courses) | https://www.coursera.org/professional-certificates/sre-devops-engineer-google-cloud | Page conflicts: header 4 weeks, FAQ about 1.5 months | Page conflicts: header 10, FAQ 5 | Not stated; the five listed course hours add to 44 | Beginner | Google Cloud core infrastructure, SRE culture, SLIs/SLOs/KPIs, reliable infrastructure design, logging and monitoring, Google Kubernetes Engine basics | Hands-on labs; graded assessments not stated |
| R3 | Linux Foundation | DevOps and SRE Fundamentals: Implementing Continuous Delivery (LFS261) | https://training.linuxfoundation.org/training/devops-and-sre-fundamentals-implementing-continuous-delivery-lfs261/ | Self-paced, 12 months access | Not stated | 30 to 40 hours of material | Intermediate | CI/CD concepts, Docker and Compose, Git and branch policies, Jenkins with pipeline as code, automated code analysis, deploying to Kubernetes, SRE practices, GitOps with Argo CD | Hands-on labs and assignments, digital badge; grading not stated |
| R4 | SSC NASSCOM (IT-ITeS Sector Skills Council, India) | Qualification file: AI DevOps Analyst, NCrF/NSQF level 5, version 2, reviewed 7 Oct 2025 | https://www.nqr.gov.in/qualification/file/SSC%20Q8112_AI%20DevOps%20Analyst_V4%20Final.pdf | Not stated | Not stated | Table reads 204 theory + 186 practical + 90 mandatory OJT = 480 | Level 5 (graduate/diploma-type entry) | CI/CD pipelines, Terraform and Ansible, monitoring and logging, DevSecOps, incident response, documentation; tool list names Git, GitLab, Jenkins, Prometheus, Grafana, ELK, Vault, Snyk, AWS Backup, cost tools, Docker, Kubernetes | Minimum aggregate pass 70 percent; theory, practical, project and viva components (weights not read) |
| R5 | SSC NASSCOM | Qualification file: Cloud Computing, NSQF level 4.5, approved 6 Feb 2024 | https://www.nqr.gov.in/qualification/file/SSC%20Q8310%20Cloud%20Computing%20Qualification%20V1.0.pdf | Not stated | Not stated | Table reads 140 theory + 340 practical + 30 OJT = 510 | Level 4.5; entry is first year of UG completed, or NSQF 4 plus 1.5 years' experience | Designing and implementing IT infrastructure in a public cloud (topic detail not read) | Not read |
| R6 | Edureka with SSC NASSCOM assessment, listed on FutureSkills Prime (NASSCOM) | Cloud and DevOps Hybrid Training Program | https://www.futureskillsprime.in/pathways/veranda-acacia-cloud-and-devops-program-by-edureka/ | Not stated; 240 days to finish after purchase | Not stated | Not stated (a search snippet showed 45 hours for a different NASSCOM-listed "VILT" variant; I did not open that page) | Not stated | CI/CD on AWS with Git, Jenkins, Ansible, Docker, Kubernetes | SSC NASSCOM assessment; projects not stated |

Attempts that did not yield usable pages: Microsoft DevOps Engineer Coursera certificate URL (404); LFS261 sibling URL (404); Caltech CTME DevOps page (opened, but showed only category headings, no DevOps programme details); Columbus State DevOps certificate (page not found); Simplilearn/Caltech and LSU pages (redirected to home pages). A search snippet attributed 9 months and, for a Purdue-branded Edureka programme, about 400 hours and 8 to 10 hours a week to university-branded bootcamps, but I could not open an official page, so these are **not** used as references.

Only R1 to R3 are conventional learning programmes with a published length; R4 and R5 are national qualification specifications (the nearest Indian benchmark for a long programme); R6 gives no hours. The set therefore has fewer than seven strong references on hours; this is stated as a limit.

## 2. Standards and market sources

**Skill frameworks (what employers' role definitions expect):**

- **AWS Certified DevOps Engineer Professional (DOP-C02)** exam guide, https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02.html (opened 2026-10-14). Domains and weights: SDLC automation 22%, configuration management and IaC 17%, resilient cloud solutions 15%, monitoring and logging 15%, incident and event response 14%, security and compliance 17%. The target candidate has two or more years of AWS experience plus programming or scripting. 65 scored and 10 unscored questions; pass mark 750 of 1,000. This is a professional-level exam, well above an entry programme, so it shows direction, not an entry target.
- **Microsoft AZ-400 study guide**, https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-400 (page dated 2026-05-31; skills measured as of 27 July 2026). Weights: processes and communications 10-15%, source control strategy 10-15%, build and release pipelines 50-55%, security and compliance 10-15%, instrumentation 5-10%. It names branching strategies, deployment strategies (blue-green, canary, ring, feature flags), secretless pipeline authentication through OpenID Connect, container and dependency scanning, pipeline cost and reliability optimisation, and Infrastructure as Code testing. Requires an earlier Azure Administrator or Developer certificate.
- **Google Cloud Professional Cloud DevOps Engineer**, https://cloud.google.com/learn/certification/cloud-devops-engineer (opened 2026-10-14). Recommends 3 or more years of industry experience including 1 or more on Google Cloud. Sections: organisation bootstrap, SRE practices, CI/CD including continuous testing for application, infrastructure and machine-learning workloads, observability, performance and cost optimisation. Two hours, 50 to 60 questions.
- **Linux Foundation KCNA** (cloud-native associate), https://training.linuxfoundation.org/kcna-program-changes/ (opened 2026-10-14). Weights: Kubernetes fundamentals 44%, container orchestration 28%, cloud-native application delivery 16%, cloud-native architecture 12%; exam update effective no earlier than 24 November 2025.
- **India: national qualification files** for AI DevOps Analyst (level 5) and Cloud Computing (level 4.5), listed as R4 and R5. The AI DevOps file explicitly lists Terraform, Ansible, Prometheus/Grafana, DevSecOps, backup and disaster recovery, cost management, Docker and Kubernetes in its tooling.

**Dated market / adoption sources:**

- **CNCF Annual Cloud Native Survey (2025 results), released 2026-01-20**, https://www.cncf.io/announcements/2026/01/20/kubernetes-established-as-the-de-facto-operating-system-for-ai-as-production-use-hits-82-in-2025-cncf-annual-cloud-native-survey/ : 82 percent of container users run Kubernetes in production (66 percent in 2023); 98 percent of surveyed organisations report adopting cloud-native techniques; 66 percent of organisations hosting generative AI models use Kubernetes for some or all inference; GitOps used extensively by 58 percent of "innovators" versus 23 percent of "adopters". Respondent count not stated on the page. No platform engineering percentage given.
- **DORA, State of AI-assisted Software Development 2025**, https://dora.dev/research/2025/dora-report/ (opened; year only, no exact date): states that AI mainly amplifies an organisation's existing strengths and weaknesses. No numbers recorded.
- **Jobs/skills demand:** I could not open a primary page with dated cloud/DevOps hiring or skills numbers. The World Economic Forum Future of Jobs 2025 digest (https://www.weforum.org/publications/the-future-of-jobs-report-2025/digest/) returned HTTP 403. I therefore quote **no** job-demand statistic.

## 3. Comparison

### 3.1 Table

| | ADIVAS cloud-devops | R1 IBM/Coursera | R2 Google/Coursera | R3 LF LFS261 | R4 NASSCOM AI DevOps Analyst | R5 NASSCOM Cloud Computing |
|---|---|---|---|---|---|---|
| Total hours | 288 scheduled | 235 (sum of listed courses) | 44 (sum of listed courses) | 30 to 40 | 480 incl. 90 OJT | 510 incl. 30 OJT |
| Calendar | 24 weeks | 6 months | 4 weeks or about 1.5 months (page conflicts) | self-paced, 12 months access | not stated | not stated |
| Hours per week | 12 | 10 | 10 or 5 (page conflicts) | not stated | not stated | not stated |
| Level | Advanced (programme label) | Beginner | Beginner | Intermediate | NSQF 5 | NSQF 4.5 |
| Linux and shell | Yes, about 40 hours (M1) | Yes (17-hour course) | Mentioned as helpful, not taught | Prerequisite | not read | not read |
| Networking / subnets | Yes, by hand and in a VPC | Not listed | Within infrastructure design | not listed | not read | not read |
| Cloud IAM and security | Deep (MFA, least privilege, Access Analyzer) | App security (OWASP) | Security within design course | not listed | DevSecOps, Vault, scanning | not read |
| Git and CI/CD | Git, PRs, branch protection, GitHub Actions | Git, CI/CD with Jenkins/GitHub Actions | CI/CD not a core course | Git, Jenkins, Argo CD | Jenkins, GitLab | not read |
| Containers | Docker, Compose, safer images, scanning | Docker, Kubernetes, OpenShift | GKE basics | Docker, Compose, Kubernetes | Docker, Kubernetes | not read |
| Infrastructure as code | Terraform, state, modules | Terraform within CI/CD course | not listed | not listed | Terraform, Ansible | not read |
| Monitoring and incidents | CloudWatch, alarms, drills, blameless notes | Prometheus, Grafana | Dedicated 14-hour course, SLOs | SRE practices | Monitoring, logging, incident response | not read |
| Backup and recovery | Yes, tested restore | Not listed | Not listed | not listed | Backup and DR tools listed | not read |
| Cost control | Yes, budgets, tags, teardown | Not listed | Not listed in courses (cert exam includes cost) | not listed | Cost management tool listed | not read |
| Kubernetes | No (named as later study) | Yes | Yes (GKE) | Yes | Yes | not read |
| Assessment | Per-module timed tasks and vivas, 30% capstone | Portfolio, 20-hour capstone | Labs | Labs, badge | 70% pass, project and viva | not read |

### 3.2 Topics ADIVAS covers that the references do not (in what I could read)

- Tested backup and restore with RPO/RTO and rollback runbooks (only R4's tool list hints at disaster recovery).
- Explicit cost control: budgets, tags, teardown evidence, and a cost report in the capstone (only R4's tool list mentions cost tools).
- Hand-worked subnet/CIDR calculation and a private-subnet VPC design.
- Terraform state protection (remote backend, locking, encryption, access).
- Leaked-secret response and secrets hygiene in Git, plus safe use of AI assistants (never pasting keys, always testing suggestions).
- Fault injection and a viva in the capstone, and evidence-based marking throughout.

### 3.3 Topics the references cover that ADIVAS misses or only mentions

- **Kubernetes and an orchestrated deployment target** (R1, R2, R3, R4, KCNA; CNCF survey figure above). ADIVAS stops at Docker and Compose.
- **SRE practice: SLIs, SLOs, error budgets** (R2, Google certification). ADIVAS has golden signals and alarms but no service-level objectives.
- **Deployment strategies**: blue-green, canary, feature flags, progressive exposure (AZ-400). ADIVAS covers rollback and an approved apply only.
- **Secretless pipeline authentication** (OIDC federation from GitHub Actions to the cloud) (AZ-400). ADIVAS teaches least-privilege tokens and secrets in Actions, but the plan does not name OIDC.
- **Testing strategy in pipelines**: integration and load tests, coverage, quality gates (AZ-400, R1).
- **Configuration management** such as Ansible (R4, R6).
- **Prometheus/Grafana and open observability tooling** (R1, R4); ADIVAS is CloudWatch-only.
- **Application-side content**: Python, microservices, serverless (R1). ADIVAS assumes some programming.
- **GitOps** (R3, CNCF survey figure above).
- **Pipeline metrics** such as lead time and time to recovery (AZ-400).

### 3.4 Dated or at-risk for 2026 and the near future

- **Platform engineering / internal developer platforms:** none of the references I opened teaches it as a unit; the CNCF release only mentions Backstage's project ranking. ADIVAS mentions it as a later-study direction. This is an advanced topic and should stay a one-session awareness item, not a module.
- **AI-assisted operations:** ADIVAS already includes responsible AI-assistant use (weeks 6, 11, 14). R4 is titled "AI DevOps" and the CNCF release links Kubernetes to AI inference; the DORA 2025 page frames AI as an amplifier. ADIVAS lacks any treatment of operating AI workloads (not needed at this level) or AIOps alerting (optional).
- **Security in pipelines:** ADIVAS covers image scanning, Dependabot-style updates, pinned actions and token permissions. Missing: dependency/licence scanning in CI, static analysis (CodeQL-type), software bill of materials, image signing. AZ-400 names several of these.
- **Terraform vs OpenTofu:** the plan already allows either. Fine.
- **Cost management:** ADIVAS is ahead of the references here. Keep it.
- **Single-cloud depth (AWS only):** consistent with vendor paths; add one "same idea on other clouds" mapping session rather than parallel labs.

## 4. Recommendation

**Keep total hours at 288 and keep 24 weeks at 12 hours a week as the standard pace, but rebalance content inside the 288 hours rather than lengthening.** The only like-for-like hour figures I could read are self-paced learner time of 235 hours (R1, six months at 10 hours a week) and national qualification files of 480 and 510 hours that include on-the-job training and are aimed at level 4.5 to 5 learners; 288 scheduled lab-heavy hours sits between them and is defensible for an Advanced institute programme with a graded capstone. The six-month calendar matches the only reference that states it (R1), and 12 hours a week is slightly above R1's 10 and the 8 to 10 hours I saw only in unopened snippets. The weak points are content, not length: no orchestration target, no SLO thinking, no deployment strategies, and thin pipeline security beyond images. Modules M1 (Linux, networks and cloud, 40.3 h) and M3 (Git and CI, 51.8 h) are the natural donors.

- **Hours:** keep 288. Do not lengthen unless Kubernetes becomes a full module (about 24 hours), in which case consider a separate follow-on course.
- **Duration at standard pace:** reasonable. 24 weeks at 12 hours a week is a realistic term for college students and working professionals; school learners may find 12 hours a week heavy alongside school.
- **Pace options and implied weeks (simple division of 288 hours):**
  - Standard: 12 h/week, 24 weeks.
  - Intensive: 18 h/week, 16 weeks; or 24 h/week, 12 weeks. Sensible only for professionals or college learners on break; labs need time to run and fail, so I would not go below 12 weeks.
  - Weekend: 8 h/week (for example two 4-hour days), 36 weeks; or 12 h/week (two 6-hour days), 24 weeks. The 36-week form is realistic for working professionals; it needs spaced-recall quizzes to hold knowledge across the longer gap.
- **Add (inside 288 hours):**
  - About 8 to 10 hours of Kubernetes basics (pods, deployments, services, deploy the lab image to a managed or local cluster), taken from M1 shell/hardening repetition and from M3 Git review time.
  - SLIs, SLOs and an error-budget exercise in M5, plus lead time, deploy frequency and time to recovery as simple measures.
  - One session on deployment strategies (rolling, blue-green, canary, feature flags) tied to the existing rollback lab.
  - OIDC federation from GitHub Actions to AWS to remove stored cloud keys; dependency and code scanning in CI (tie into week 12 and the capstone pipeline).
  - A short "platform engineering and AI-assisted operations" awareness session in week 21 revision.
- **Move:** bring a first Terraform lab earlier if possible; networking calculations can be shortened to what the VPC lab needs.
- **Drop or trim:** repeated Linux command practice in weeks 1 to 3, and some rebase detail in week 9. Do not drop cost, backup/restore or state protection; they distinguish the programme.
- **Confidence: medium.** Reasons: official vendor and CNCF pages gave solid content direction and exam weights; but only three conventional programmes gave readable hours, one page contradicts itself, the two national qualification hour figures were machine-extracted, and no primary job-demand statistic could be opened. Hours conclusions are therefore medium; the content gaps (Kubernetes, SLOs, deployment strategies, OIDC) are higher confidence because several independent pages agree.

## 5. Unverified

- Exact hours, weekly time and calendar for any university-branded bootcamp (Caltech, Purdue and others): official pages did not open or showed no DevOps detail.
- Edureka/NASSCOM hours; a search snippet claiming 45 hours for a "VILT" variant was not opened.
- Whether the two NASSCOM qualification hour tables read correctly (204/186/90 = 480 and 140/340/30 = 510): derived by decoding PDF text myself. Module-level hours, assessment weights and the Cloud Computing file's topic list were not read.
- Whether the Google programme is 4 weeks at 10 hours or 1.5 months at 5 hours (the page states both).
- Any job-demand or salary statistic: none quoted because no primary dated source opened (WEF page gave HTTP 403).
- Platform-engineering adoption figures: the CNCF release gives none.
- Microsoft DevOps Engineer Coursera route and a Linux Foundation DevOps/SRE sibling course: URLs returned 404.
- AWS exam domain 1 weight (22%) is from the official guide index; individual task statements were not opened.
- The LF page says 30-40 hours but third-party sellers show 32 or 40; I used the official page only.
- Competitor classroom institutes in Madurai/Tamil Nadu were not researched.
