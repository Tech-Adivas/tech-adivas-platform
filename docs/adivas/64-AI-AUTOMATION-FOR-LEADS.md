# 64. Guide: AI automation in the leads and follow-up feature (2026-11-15)

**Principle:** AI suggests, a person decides. Nothing is sent to a family or a client by AI on its own, no suggestion changes a stage or an owner without a click, and AI never states fees, recognition, outcomes or level claims (decision: Option A).

## What exists to build on
- A provider layer for Anthropic or OpenAI (`lib/tutor.ts`), a usage log with a monthly token budget and optional cost (`lib/ai-usage.ts`), and an evidence-before-answer gate (`lib/ai-decision-gate.ts`). The AI provider key is **not set on the live site**, so every feature below starts switched off.
- The data AI would read already sits in one place: the enquiry record, its timeline, follow-ups, tags, custom fields and the website form message.

## Use cases, best first
| # | Use | What the person sees | Risk | Effort |
|---|---|---|---|---|
| 1 | Summary and next action | "Summarise" on an enquiry: three lines of history and a suggested next step with a date. One click to use it as the next action. | Low | Small |
| 2 | Pull details from pasted text | Paste a WhatsApp chat or an email; AI fills name, course, batch preference, parent name, city and requirement for the person to confirm. Also clears messy imported cells. | Low | Small |
| 3 | Draft a reply (Tamil or English) | "Draft reply" gives text from approved wording and the enquiry's facts, shown for editing and copy. Never sent by AI. | Medium (tone, claims) | Medium |
| 4 | Read intent and urgency | Tags a message as fee question, demo request, complaint, not interested, with a suggested priority the person can accept. The numeric lead score stays rule-based so it can be explained. | Low | Medium |
| 5 | Daily briefing | Each counsellor's top 10 with a one-line reason each, from rules plus an AI-written summary. | Low | Small |
| 6 | Win-back drafts | For lost or stale enquiries grouped by reason, suggested re-contact messages for review. | Medium | Medium |
| 7 | Voice notes and calls | Tamil speech to text and a summary after a call. Needs consent and a speech provider. | Higher | Large |
| 8 | Answering WhatsApp automatically | A bot answers common questions from approved facts only and hands over to a person when unsure. Last, optional, and only after 1 to 6 are trusted. | High | Large |

## How to build it safely
1. **One module** (`lib/crm-ai.ts`) that all features use. It calls the existing provider, writes every call to the usage log, and stops when the monthly budget is used.
2. **Switches:** `CRM_AI=on` plus one switch per feature, all off by default. A failing or slow provider must never block saving an enquiry.
3. **Send as little as possible.** Remove phone numbers and email addresses before a prompt; use first names; cut history to the last 20 entries; never send consent or do-not-contact people to any drafting feature.
4. **Ask for structured answers** (JSON in a fixed shape), validate them on the server, and discard anything that does not match. A suggestion is stored as a suggestion (`fc_ai_suggestions`: enquiry, kind, text, model, created, accepted by) so it can be audited and measured.
5. **Guardrails in the prompt and in code:** no fee, discount, refund, placement, recognition or "guaranteed" language; wording only from the approved fact list (the same facts the Ask feature uses); respect do-not-contact; reply in the person's language.
6. **Measure before widening:** keep about 50 real enquiries (names removed) as a test set. Track how often suggestions are accepted, how much people edit drafts, and any bad suggestion reported. Run in "shadow mode" first (suggestions logged, not shown), then show to two counsellors, then everyone.
7. **People and privacy:** confirm the provider's data terms for customer data; add a line to the enquiry form notice that messages may be summarised by software to help staff reply; set a retention period for suggestions; include them in data export and erasure.
8. **Cost:** use a small, fast model for reading and classifying and a larger one only for drafting. Typical suggestions are a few hundred tokens; the budget caps the total.

## Order of work
1. Foundation (module, switches, suggestion table, usage and budget, test set).
2. Summary and next action, pasted-text extraction.
3. Draft reply and intent reading.
4. Daily briefing and win-back.
5. Decide on voice and on a WhatsApp bot after real results.

## What you need to provide
- An AI provider account and key, added as a secret (never in the chat).
- The approved wording and facts for replies (the Ask facts can be reused), including what must never be promised.
- Names of two counsellors to pilot, and a decision on retention.
