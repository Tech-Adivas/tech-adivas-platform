# Enterprise-ready EdTech platform: requirements, what exists, what is missing

Date: 2026-10-25. Status: PLAN ONLY. Nothing in this report is built yet except item B5 (the automated-access filter, built today on branch release-85, not deployed). Every build item below waits for owner approval.

## How to read this

- **Done** = in the code and in tests or live. **Partial** = built but off, incomplete, or unproven. **Missing** = not in the repo. **Decision** = needs an owner choice before any work.
- Evidence is the file, migration, document or test that shows it. "Unverified" means I could not confirm it from the repo and a person must check the live system.
- Effort is working days for one developer, an estimate and not a commitment. Priority: P1 before the first enterprise customer, P2 within a quarter, P3 later.
- "Billions of people" is not a target this architecture can or should promise. Section H sets honest scale tiers, with what each needs.

## A. Identity and access

| # | Requirement | Status | Evidence | Gap and action | Effort | Pri |
|---|---|---|---|---|---|---|
| A1 | Role-based access, least privilege | Done | `lib/rbac.ts`: 10 roles (super_admin, institute_admin, admin, academic_head, finance_admin, counsellor, trainer, recruiter, parent, learner); maker-checker on fees | None. Add a permissions matrix document for customers | 1 | P2 |
| A2 | Secure sessions | Done | Doc 12: hashed 256-bit tokens, HttpOnly/Secure/SameSite=Strict, 5-session cap, idle timeouts, logout ends session, tests | Learner sessions have no idle timeout (7 days): consider 24 h on shared devices | 1 | P3 |
| A3 | Password storage | Done | PBKDF2, 600,000 iterations, salted | Consider argon2id later | 2 | P3 |
| A4 | Multi-factor authentication | Partial | Built and tested; switched OFF by owner decision on 2026-10-13 (`MFA_REQUIRED`) | **Decision.** Enterprise buyers ask for MFA on admin roles. Recommend ON for super_admin, institute_admin, finance_admin only | 0.5 | P1 |
| A5 | Single sign-on (OIDC/SAML) for corporate cohorts | Partial (design only) | `docs/adivas/51-SSO-DESIGN.md`: 3-phase plan, 14 to 19 days; nothing built | Needs a pilot customer and a decision on the identity broker (Google Identity Platform). Build only when a customer asks | 14 to 19 | P1 if a customer is waiting |
| A6 | Automatic user provisioning (SCIM) | Missing | SSO doc lists it as phase 3 | Defer behind A5 | 8 to 12 | P3 |
| A7 | Organisation (tenant) model: company, cohorts, org admin | Missing | No `organisation_id`; "organisations" appears only in the readiness quiz | Required for A5, E3 and F-branding. Additive migration, no data moved | 5 to 7 | P1 |
| A8 | Sign-in event alerts | Missing | Doc 12 open item 5 | Alert on failed bursts and new-device staff sign-ins | 2 | P2 |

## B. Security and compliance

| # | Requirement | Status | Evidence | Gap and action | Effort | Pri |
|---|---|---|---|---|---|---|
| B1 | Transport security and headers | Done | TLS 1.3, HSTS (with subdomains), X-Frame-Options, nosniff, COOP/CORP, referrer and permissions policy | None | 0 | |
| B2 | Content-Security-Policy without `unsafe-inline` | Partial | Doc 12 open item 2: inline scripts still allowed | Needs nonce rendering, which ends static caching. Weigh cost against benefit | 5 to 8 | P3 |
| B3 | Web application firewall and edge limits | Partial | Edge policy `adivas-edge` (600 requests a minute per address) exists per doc 12. Rule contents unverified | Verify rules; add OWASP rule set and a login rate rule (already noted as pending). Costs a few dollars a month: needs approval | 2 | P1 |
| B4 | Per-visitor rate limits | Partial | Forms and verify page limited per address; needs `TRUSTED_PROXY_HOPS=2` on both services (unverified live) | Confirm the variable is set in production | 0.25 | P1 |
| B5 | Automated-access filter (scrapers) | Done today, not deployed | `lib/bot-filter.ts`, `proxy.ts`, 8 new tests, e2e checks | Deploy with release 85. Deterrent only; allows search engines | done | P1 |
| B6 | Tamper-evident audit log | Done | Migration 041: SHA-256 hash chain, update/delete refused, `lib/audit-chain.ts` verifies | Add customer-facing audit export (see E4) | 2 | P2 |
| B7 | Privacy rights (India DPDP) | Done / Partial | Migration 022 (erasure requests), 060 (consent record), profile export; consent on forms | Retention schedule, breach-response procedure and grievance-officer page are not in the repo | 3 | P1 |
| B8 | Data residency | Done | Cloud SQL and Cloud Run in `asia-south2` (Delhi) | Document it in the security pack | 0.25 | P2 |
| B9 | Encryption at rest, secrets handling | Partial | Cloud SQL and buckets encrypted by default; secrets in Secret Manager | Record customer-managed keys as not used; document | 0.5 | P2 |
| B10 | Vulnerability management | Partial | `pnpm audit` in CI, advisory only (3 moderate findings at last run) | Add SAST, secret scanning and automatic dependency updates; fail CI on high | 2 | P2 |
| B11 | Independent penetration test | Missing | None | Commission a test before enterprise sales; budget is the owner's decision | external | P1 |
| B12 | Security contact file and disclosure policy | Missing | No `security.txt` in `public/` | Add `/.well-known/security.txt` | 0.25 | P1 |
| B13 | Certifications (ISO 27001, SOC 2) | Missing | None | Not needed for first customers; start with a controls register and policies | 10+ | P3 |
| B14 | Data processing agreement and customer security pack | Missing | None | Draft with a lawyer; I can prepare technical annexes | 3 | P1 |

## C. Learning platform

| # | Requirement | Status | Evidence | Gap and action | Effort | Pri |
|---|---|---|---|---|---|---|
| C1 | Course catalogue, curriculum, labs, projects | Done | 27 public courses; `content/courses`; validator in CI | None | 0 | |
| C2 | Assessment engine: question bank, quizzes, grading, anti-cheat basics | Done | Migration 004, `lib/quiz.ts`, `lib/grading.ts`; 20-question rule; review workflow | Add item analysis (difficulty, discrimination) reports | 4 | P3 |
| C3 | Gradebook, attendance, assignments, batches, timetables | Done | Migrations 002, 015, 036, 049; trainer and learner pages | None | 0 | |
| C4 | Certificates with public verification | Done | `/verify/[code]`, 300 dpi template, rate limited | None | 0 | |
| C5 | Parent, trainer, recruiter, counsellor portals | Done | `app/parent`, `app/recruiter`, placement hub (014) | None | 0 | |
| C6 | Content studio with review and publish | Done | Migration 009; draft staging script | Studio override of files is easy to forget: add a visible "differs from file" flag | 2 | P2 |
| C7 | AI tutor and AI-assisted tools | Done | Migrations 011, 024; usage metering | Add per-organisation AI usage limits for enterprise | 2 | P2 |
| C8 | Recorded module videos | Partial | Built; OFF (`MODULE_VIDEOS_ENABLED`); needs media decisions (docs 47 to 49) | Owner said not to promise it on the site yet | 3 | P3 |
| C9 | Live classes | Partial | Google Meet link support built (063); service account not set | Configure when needed | 2 | P3 |
| C10 | Learning standards: LTI 1.3, QTI 3.0, xAPI, SCORM | Missing | Named as goals in `01-AUDIT.md`; no code | LTI 1.3 lets corporate LMSs launch ADIVAS courses. Build only on request | 15+ | P2 |
| C11 | Discussion, community, peer review | Missing | None | Optional; trainer messaging exists | 8 | P3 |
| C12 | Mobile experience (installable web app) | Missing | No manifest or service worker | A web manifest and offline shell is small. A native app is separate | 3 | P2 |
| C13 | Accessibility to WCAG 2.2 AA | Partial | `scripts/ui-check.mjs` enforces contrast, target size, focus rules at 5 widths and 2 themes; no screen-reader or assistive-technology test | Commission an accessibility audit and fix list; publish a conformance statement | 8 | P1 |
| C14 | Languages | Partial | English plus Tamil for school questions and labs | No translation framework; all UI strings are in code. Needed only if more languages are sold | 10+ | P3 |

## D. Commerce

| # | Requirement | Status | Evidence | Gap and action | Effort | Pri |
|---|---|---|---|---|---|---|
| D1 | Fee management with approval | Done | `lib/fees.ts`, maker-checker; public fees | None | 0 | |
| D2 | Invoices and manual payment recording | Done | Migration 043; `/admin/invoices`; duplicate-reference guard | None | 0 | |
| D3 | Online payment (cards, UPI, netbanking) | Missing | No gateway code | **Decision:** Razorpay or Cashfree. Hosted checkout plus signed webhook into the existing payments table | 6 to 8 | P1 |
| D4 | Refunds, credit notes, GST invoices | Partial | GST can be switched (`GST_APPLIES`); no refund flow | Needs the accountant's rules | 4 | P2 |
| D5 | Enterprise quotation and PO workflow | Partial | `41-QUOTATION-PROPOSAL.md`, migration 061 commercial terms | Build once SSO or LTI customers exist | 5 | P2 |
| D6 | Lead capture and follow-up | Done | Migrations 018, 040, 059, 060; WhatsApp CTA; consent record | None | 0 | |

## E. Administration, reporting and integration

| # | Requirement | Status | Evidence | Gap and action | Effort | Pri |
|---|---|---|---|---|---|---|
| E1 | Admin console | Done | `/admin/*`: accounts, fees, leads, questions, studio, invoices, attendance | None | 0 | |
| E2 | CSV exports | Done | `app/api/exports` | None | 0 | |
| E3 | Per-organisation reports (roster, progress, completion) | Missing | Needs A7 | Part of SSO phase 2 | 4 to 5 | P1 with A7 |
| E4 | Customer-facing audit export | Missing | Audit exists internally | After A7 | 2 | P2 |
| E5 | Analytics | Partial | Site events (031, 054); no dashboards or warehouse export | Add a reporting view and BigQuery export | 6 | P2 |
| E6 | Public API and webhooks | Missing | Internal JSON routes only; no OpenAPI, no keys, no webhooks | Needed for HR and ERP integration. Start with read-only roster and progress API, API keys, webhooks for completion | 12 | P2 |
| E7 | White-label branding per organisation | Missing | Single brand | After A7 | 4 | P3 |

## F. Reliability and operations

| # | Requirement | Status | Evidence | Gap and action | Effort | Pri |
|---|---|---|---|---|---|---|
| F1 | Repeatable releases with a gate | Done | `scripts/ci.sh`: types, content, 831 unit tests, 688 end-to-end checks, build, audit; canary then traffic; rollback revisions recorded | None | 0 | |
| F2 | Database backups and point-in-time recovery | Done | Daily backups kept 14 days, PITR (doc 09); backup taken before each release | Run and record a restore drill; define RPO and RTO | 1 | P1 |
| F3 | High availability database | Missing | Cloud SQL is single-zone, 1 vCPU (doc 09) | Regional HA roughly doubles the database cost; owner decision | 1 | P1 for enterprise SLAs |
| F4 | Monitoring and alerts | Done | Uptime checks, 6 alert policies, notification channel (record of 2026-10-13) | Verify still active; add sign-in alerts (A8) | 1 | P2 |
| F5 | Status page and incident process | Missing | Doc 22 covers checks, not communication | Public status page and an incident runbook | 2 | P2 |
| F6 | Service levels (SLA, SLO) | Missing | None defined | Write targets only after F2, F3 and F5 | 1 | P2 |
| F7 | Load and capacity testing | Missing | No test tool in the repo | Needed before claiming any scale. k6 scenarios for browse, sign-in, quiz | 4 | P1 |
| F8 | Infrastructure as code and a staging environment | Missing | Manual gcloud steps in the runbook; canary revisions are the only pre-production check | Terraform for core resources and a staging project | 8 | P2 |
| F9 | Error tracking and tracing | Missing | Logs only | Add error tracking and request tracing | 3 | P2 |
| F10 | Content delivery network and caching | Unverified | Static caching on public pages; CDN on the load balancer not confirmed | Check the load balancer; enable CDN for static assets | 1 | P2 |

## G. Experience quality

| # | Requirement | Status | Evidence | Gap and action | Effort | Pri |
|---|---|---|---|---|---|---|
| G1 | Consistent design system, light and dark | Done | Doc 18; navy corporate theme (release 80 to 84); UI audit | Keep the audit in CI | 0 | |
| G2 | Performance budgets | Unverified | `scripts/seo-audit.mjs` exists; no Lighthouse or Core Web Vitals gate | Add budgets and a field-data check | 2 | P2 |
| G3 | SEO | Done | Docs 13 and 23; sitemap, robots, structured data, canonical host | None | 0 | |

## H. Scale: what "very large" needs, in tiers

| Tier | Meaning | What the current design covers | What must change |
|---|---|---|---|
| 1 | Up to about 10,000 learners, 500 online at once | Yes, with the single database after F7 proves it | F7 load test; F3 HA |
| 2 | Up to about 100,000 learners, 5,000 at once | Not yet | Bigger database plus read replica, connection pooling, CDN (F10), background jobs for notifications and exports, caching of public pages |
| 3 | Up to millions of learners | No | Message queue, separate read models for dashboards, media on a video platform, multi-zone then multi-region deployment, a data warehouse |
| 4 | "Billions" | No credible single-site design | This is the scale of national or global platforms. Plan for it only if a government or multi-country partner exists |

## I. Recommended order (nothing starts without approval)

**Phase 0: this week, small and cheap (about 4 days).** Deploy B5, B12 (`security.txt`), B4 check, F2 restore drill, A4 decision (MFA for admin roles), B3 verify the edge policy.

**Phase 1: before the first enterprise customer (about 6 to 8 weeks).** A7 organisation model, E3 reports, A5 SSO if a customer waits, D3 online payment, F3 and F7 (HA and load test), B7 DPDP pack, B11 penetration test, B14 customer security pack, C13 accessibility audit.

**Phase 2: within a quarter.** E6 public API, F5 and F6 status page and SLAs, F8 infrastructure as code and staging, C10 LTI 1.3, B10 scanners, E5 analytics export, C12 installable app.

**Phase 3: when asked.** SCIM (A6), certifications (B13), community (C11), more languages (C14), tier 3 scale work.

## J. Decisions needed from the owner

1. MFA for admin roles: on or off (A4).
2. Payment gateway: Razorpay or Cashfree (D3).
3. Database high availability and the monthly cost it adds (F3).
4. Whether a pilot corporate customer exists, which decides if SSO and the organisation model start now (A5, A7).
5. Budget for an external penetration test and an accessibility audit (B11, C13).
6. Whether to apply Cloud Armor rules and reCAPTCHA (B3) and accept the small monthly cost.

## K. What I did not verify

- The live Cloud Armor rules, alert policies, uptime checks and `TRUSTED_PROXY_HOPS` value: read from documents, not from the live project.
- Whether the load balancer serves static files through a CDN.
- Real-world performance under load: no load test has ever been run.
- Any legal or tax matter (DPDP wording, GST, refund rules): these need a lawyer or accountant.

## Status update (2026-10-25): decisions held for the next phase

The owner has put these six items on hold. Nothing in them is to be started, priced or switched on until the owner reopens them:
1. MFA for admin roles (stays OFF).
2. Payment gateway choice.
3. High availability for the database.
4. Whether a pilot corporate customer exists (so SSO and the organisation model wait).
5. Budget for the penetration test and the accessibility audit.
6. Cloud Armor and reCAPTCHA spend.
