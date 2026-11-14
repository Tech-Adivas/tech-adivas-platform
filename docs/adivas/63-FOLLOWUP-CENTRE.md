# 63. Enquiry Follow-up Control Centre (built 2026-11-14, local, not committed or deployed)

Where: `/admin/follow-up` (staff only, school site). Two workspaces: School admissions and Business opportunities.

**Data:** migration 093 adds `fc_enquiries`, `fc_followups`, `fc_notes`, `fc_decisions` (append-only) and `fc_imports`. It does not change `leads` or the public enquiry form. No fee or price column exists. Code: `lib/followup-centre.ts`, `app/api/followup/route.ts`, `app/admin/follow-up/`. Tests: `tests/followup-centre.test.mjs` (13).

**Access (reuses the lead permissions):** administrators and the super administrator see and change everything, and alone may hand over any enquiry, confirm an admission or a win, re-open a closed enquiry, import, and record decisions. Counsellors see and work on enquiries they own or share. Managing director, directors and managers can read but not change. Learners, parents, trainers and finance have no access.

**Stages:** School: New, Contacted, Requirement noted, Counsellor handoff, Demo or visit booked, Demo or visit done, Qualified, Applied, Admitted, Lost, On hold. Business: New, Contacted, Requirement noted, Discovery call booked, Proposal sent, Negotiation, Won, Lost, On hold. Defaults: stale after 5 days (School) or 10 days (Business) without contact; a new enquiry's first action is due in 4 hours.

**Rules enforced:** every open enquiry needs a next action and date (completing a follow-up asks for the next one, or the enquiry shows "No next step"); lost needs a reason; on hold needs a note; confirming and re-opening are for administrators; a handoff needs a note and tells the new owner; duplicate phone or email in the same workspace asks before saving a second record.

**Reminders:** the hourly notify job (`followupReminders`) tells owners when a follow-up falls due and, once a day, how many are overdue.

**Import:** CSV only (save a spreadsheet as CSV). Column mapping, row-by-row check, duplicate skipping, "Legacy" flag, list of skipped rows; up to 1,000 rows per import. A button copies website leads into the School workspace once each.

**Not built (decide before relying on it):** automatic WhatsApp capture (needs the WhatsApp Business API; capture is manual), a live copy of Tech Adivas enquiries from the separate business database (use CSV import for now), drag-and-drop on the pipeline board, XLSX upload.

## Automatic WhatsApp capture (added 2026-11-14; SWITCHED OFF at the owner's request, 2026-11-14)
**Status: off.** The webhook address answers 404 and nothing is received or stored unless `WHATSAPP_CAPTURE=on` is set on the education service, in addition to the three values below. It is not set anywhere, so the feature is off even if this code ships. Turning it on later is a settings change plus the Meta steps.

Code: `lib/whatsapp-capture.ts`, `app/api/whatsapp/route.ts`, migration 094 (`fc_wa_messages`, `needs_reply`, `last_inbound_at`). Tests: `tests/whatsapp-capture.test.mjs` (10).

**Behaviour:** a message to the business number opens a School or Business enquiry (source WhatsApp, the message as the requirement, a "Reply" follow-up due now). School enquiries go to the least-loaded counsellor; Business enquiries stay unassigned and the administrators are told. A message from a known number is added to that enquiry, marked "Customer replied on WhatsApp" (view "Needs reply", the first view shown), one reply follow-up is scheduled and the owner gets at most one alert per ten minutes. Answering (a contact note or a completed follow-up) clears the mark. A closed enquiry is never re-opened automatically; its owner is told. Repeated deliveries change nothing (WhatsApp message id); a failed save is retried by Meta. Only shortened text, number and profile name are kept; pictures, voice and documents are recorded as a label only.

**Security:** the endpoint refuses everything unless `WHATSAPP_APP_SECRET` is set, checks `X-Hub-Signature-256` in constant time, and answers Meta's one-time check only with `WHATSAPP_VERIFY_TOKEN`. It exists on the school site only.

**To switch it on (owner and Meta steps, nothing here is done yet):**
1. In Meta Business, create or open the WhatsApp Business app and its Cloud API number. Note the phone number id and the app secret.
2. Put these values in Secret Manager and on the education service: `WHATSAPP_CAPTURE=on`,  `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN` (any long random string you choose) and `WHATSAPP_PHONE_NUMBER_ID` (feeds School). For a second number for business enquiries set `WHATSAPP_NUMBER_TRACKS="<school id>:school,<business id>:business"`.
3. In the app's WhatsApp configuration set the callback URL to `https://school.techadivas.com/api/whatsapp` with the same verify token, and subscribe to the `messages` field.
4. Send a test message from a personal phone. It should appear under "Needs reply" within seconds. The Import tab shows whether the set-up is complete.

**Not included:** sending replies from the portal (staff reply in WhatsApp as now), downloading pictures or documents, a retention period for stored messages (owner decision), and the existing outbound reminders are unchanged.

## CRM Phase 1 (built 2026-11-15, local, not committed or deployed)
Code: `lib/crm.ts`, `lib/spreadsheet.ts`, migration 095. Tests: `tests/crm.test.mjs` (11).

- **One system.** Every website lead is copied into the centre the moment it is created (the hourly job also catches TCPS leads and anything missed). A person typed in by hand earlier is linked to the lead, not duplicated. A repeat submission of the form adds a note, marks "customer replied" and tells the owner. `/admin/leads` is now a read-only intake log with a banner pointing here (the API is unchanged).
- **Priority and reply deadline.** Hot, warm, normal carry over from the lead (reply within 4, 24 or 48 hours). "Reply overdue" is a view, a chip and a dashboard-ready flag.
- **Timeline.** One list per person: notes, stage moves, handoffs, WhatsApp, website form, merges, imports, completed follow-ups and applications. Admission applications are started from the enquiry (for website leads that name a course) and still decided on the Applications page.
- **Tags, custom fields, parent or guardian, city, consent and do-not-contact.** Administrators define up to 40 custom fields (text, number, date, choice) per workspace; values are checked on every save.
- **Saved views** (private, or shared by administrators) and **bulk actions** on up to 100 selected enquiries: tag, untag, priority, schedule a follow-up, move stage, assign owner (administrators). Failures are listed with the reason.
- **Duplicates and merge.** Duplicates are found by phone or email; administrators merge two records, keeping notes, follow-ups, tags and messages. The merged-away record disappears from view.
- **Import like a CRM.** CSV, Excel .xlsx and vCard .vcf. Add only, update only, or both; match by phone, email or either; auto-matched columns including custom fields; saved mapping templates; defaults (source, stage, priority, tags, consent); owners (none, one person, round-robin across counsellors, from an owner-email column); first follow-up; preview with counts and reasons; skipped rows downloadable as CSV; history; undo within 7 days (removes only records nobody has worked on; updates to existing records are not reversed). Each row needs a name and a phone or an email.
- **Access:** unchanged (counsellors see their own and shared; administrators everything; oversight roles read-only).

**Not in this phase (next):** lead score, assignment and escalation rules, automation rules, message templates with merge fields, daily digest, family linking, demo and visit calendar, batch-aware pitching, campaign and source reports, win-back lists. Counsellor "call list" mode and Excel date columns formatted as text are also pending.
