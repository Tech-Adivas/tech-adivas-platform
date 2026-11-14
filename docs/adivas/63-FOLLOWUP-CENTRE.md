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
