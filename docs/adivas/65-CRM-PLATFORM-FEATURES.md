# 65. Adivas CRM platform: approved feature plan (Option C, 2026-11-15)

**Decision:** the CRM becomes its own application with its own code, database, users, second-step sign-in and address (for example crm.techadivas.com), like the independent Finance design. The current Follow-up centre inside the school portal is the working prototype; its data and screens move across, and the school portal keeps only a link and the read-only Leads log.
**Rules that carry over:** no course fee or price is shown or stored in the CRM. AI suggests, a person decides; nothing is sent to a family or client by AI on its own. No recognition, outcome or level claims. Every production step needs fresh approval.

Phase key: **P0** foundation and move, **P1** enterprise core, **P2** automation and channels, **P3** AI copilot, **P4** intelligence and agents. Size: S about a few days, M about a week or two, L several weeks.

## 1. Platform foundation (P0)
| Feature | What it gives you | Size |
|---|---|---|
| Independent application and database | Own repository, own database on the existing SQL instance, own Cloud Run service, own secrets and service accounts, own release gate and tests | L |
| Own users, roles and sessions | CRM sign-in with enforced second step (authenticator), idle timeout, device and session list, forced sign-out | M |
| School link (signed, queued, retried) | Staff directory, courses and batches copied in read-only; website enquiry forms deliver leads to the CRM through a signed message with an outbox, retries and an alert if delivery fails; admission applications go back to the school system and their decision returns | L |
| Move of the current data | Every Follow-up centre record, note, follow-up, import and decision copied across with counts checked on both sides; school portal screen becomes a link | M |
| Environments | A test copy of the CRM with fake data for trying releases first | S |
| Operations | Health checks, alerts, backups with point-in-time restore, restore drill, runbook | M |

## 2. Core CRM data (P1)
| Feature | What it gives you | Size |
|---|---|---|
| People and organisations | One record per person, one per college, school or company, with links (a parent with children, a contact at a company) | M |
| Opportunities (business) | Pipeline per workspace with configurable stages and win probability; optional amount hidden unless finance roles are granted (off by default) | M |
| Admission journeys (school) | Enquiry, demo or visit, application, admission, batch seat in one view with drop-off at each step | M |
| Configurable pipelines, stages and fields | Administrators add stages, custom objects, fields, layouts and required fields per workspace without a developer | L |
| Workspaces | School admissions, Tech Adivas business and TCPS each with their own pipelines, teams, templates and reports | M |
| Activities | Calls, WhatsApp, email, meetings, visits, tasks and notes on one timeline per person | M |
| Documents | Private attachments with virus scan, size and type limits, access by record | M |
| Duplicate detection and merge | Exact and fuzzy (spelling and transliteration), with a review queue and undo window | M |
| Lists and segments | Saved audiences from filters, for campaigns and reports | S |
| Import and export | CSV, Excel and vCard import with mapping, undo and history (built); scheduled and on-demand exports with an audit entry | S |

## 3. Enterprise controls (P1)
| Feature | What it gives you | Size |
|---|---|---|
| Roles, teams and territories | Role permissions plus team and territory scoping; record sharing rules; manager sees their team | M |
| Field-level security | Hide or mask phone, email or notes per role (read-only managers see masked numbers) | M |
| Single sign-on | Sign in with the company Google Workspace or Microsoft account, with the second step still enforced | M |
| Immutable audit trail | Who viewed, changed, exported or merged what and when; searchable; exported to storage that cannot be edited | M |
| Consent and do-not-contact | Consent per person and per channel with date and source; contact is blocked where it was withdrawn | M |
| Privacy tools | Export one person's data, erase or anonymise on request, retention rules per record type, legal hold | M |
| Approvals | Maker-checker for sensitive actions (bulk delete, merge of many, export of a full list, role changes) | M |
| Security policies | IP allow-list, sign-in alerts for new devices, session limits, secret rotation, encryption of stored contact data | M |
| Open API and webhooks | Scoped API keys, rate limits and signed outgoing webhooks so other systems can read and write | M |
| Admin console | Users, teams, fields, pipelines, templates, rules, integrations, import templates and AI settings in one place | M |
| Accessibility and languages | WCAG 2.1 AA, English and Tamil screens and messages | M |

## 4. Productivity and channels (P2)
| Feature | What it gives you | Size |
|---|---|---|
| Unified inbox | WhatsApp, email and SMS conversations in one place, linked to the person, with assignment and "needs reply" | L |
| WhatsApp Business (two-way) | Automatic capture of enquiries (built, switched off), sending approved template messages, delivery and read status | L |
| Email | Workspace mailbox sync or send-only, open tracking optional, templates | M |
| Calendar and bookings | Demo and visit slots with capacity, booking links, round-robin hosts, reminders to the person, no-show recovery | L |
| Calling | One-tap call, optional call log and recording through a telephony provider | M |
| Templates | Tamil and English messages with merge fields (name, course, batch date); approved wording only | M |
| Sequences | Multi-step follow-up plans (day 0 message, day 2 call, day 5 reminder) that stop when the person replies | M |
| Tasks and reminders | My day, call list mode, daily digest, push and email reminders | M |
| Mobile app (installable) | Phone-first screens, offline notes that sync later | L |

## 5. Automation engine (P2)
| Feature | What it gives you | Size |
|---|---|---|
| No-code workflows | When something happens and conditions hold, do actions: create a task, change owner, tag, notify, send an approved template | L |
| Assignment rules | Round-robin, least-loaded, language, course, territory, working hours and leave cover | M |
| SLA and escalation | Reply deadlines by priority, warnings before breach, escalation to a manager, breach reports | M |
| Rule-based lead score | Explainable score and Hot/Warm/Cold with the reasons shown | M |
| Recovery and win-back | No-show recovery, stale and lost enquiry campaigns with consent checks and send limits | M |
| Scheduled jobs and queues | Reliable background work with retries and a failure dashboard | M |

## 6. AI automation (P3 and P4)
All AI features are off by default, switch on per feature, work only through one governed gateway, and show their reasoning for a person to accept.
| Feature | What it gives you | Phase | Size |
|---|---|---|---|
| Conversation summary and next best action | Three-line summary and a suggested next step and date, one click to apply | P3 | M |
| Smart capture | Paste a chat, email, voice-note text or a photo of a form; fields are filled for confirmation | P3 | M |
| Reply drafting | Tamil or English draft from approved facts and the person's history; edited and sent by a person | P3 | M |
| Intent, language and urgency reading | Tags fee question, demo request, complaint, not interested; suggests priority and routing | P3 | M |
| Daily copilot briefing | Each counsellor's top enquiries with a reason each, and what to do first | P3 | S |
| AI search | Ask in plain words ("hot enquiries from Madurai with no call this week"); answers only from records the person may see | P3 | M |
| Data cleaning | Suggest duplicate merges, fix names and phone formats, map imported columns and course names | P3 | M |
| Call and meeting transcripts | Tamil and English transcription with summary and action items; needs consent | P4 | L |
| Forecasting | Expected admissions and opportunities by month and batch from stage and history; shows its uncertainty | P4 | L |
| Risk signals | Likely no-show, going cold, or at risk of loss, with the reasons | P4 | M |
| Campaign copy and testing | Draft messages for a segment, compare versions, learn what gets replies | P4 | M |
| WhatsApp assistant | Answers common questions from approved facts only and hands over to a person when unsure or on request | P4 | L |
| Agent tasks with approval | An AI agent prepares work (follow-up plan for 40 stale enquiries) that waits in an approval queue | P4 | L |
| AI governance console | Every AI call logged (who, feature, tokens, outcome), monthly budget, prompt and version registry, redaction of phone and email before any call, accept and edit rates, a test set to catch regressions, kill switch per feature | P3 | L |

## 7. Analytics (P1 to P4)
Dashboards by workspace, funnel and cohort conversion, source and campaign report (no cost or fee data), response-time and SLA reports, owner workload and activity, win and loss reasons, scheduled email reports, a report builder, and a nightly export to a warehouse table set for your own analysis.

## 8. Integrations
School application (staff, courses, batches, applications), the three websites' enquiry forms, WhatsApp Business Cloud API, email, SMS (existing provider), telephony, Google Calendar and Meet, Zoho and spreadsheet import and export, outgoing webhooks and API.

## 9. Order of work
P0 foundation and move, then P1 enterprise core. P2 channels and automation next. AI governance and the first AI features (summary, smart capture, reply drafts) arrive in P3, and forecasting, transcripts, the WhatsApp assistant and agents in P4. Each phase is released separately: backup, build, migrate, canary, smoke, traffic, with your approval at every step.

## 10. Needed from you
Address (for example crm.techadivas.com); who gets access and the second-step rule; Google Workspace or Microsoft for sign-in; the WhatsApp Business number and Meta set-up; an AI provider key (kept as a secret); an email and a telephony provider; retention periods; whether opportunities may carry an amount; Tamil review of templates and AI wording.
