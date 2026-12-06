# Platform audit, 2026-10-31

Scope: school, TCPS and corporate sites, learner and staff portals, APIs. Method: scripted walkthrough of the local demo (11 demo accounts), a link and SEO crawl of 104 pages, a per-role API permission sweep, a create/read/update/delete (CRUD) run, the existing responsive and dark-mode audits, and a review of production logs, health and monitoring. No production data was changed. Nothing here was fixed except where stated.

## What was tested

| Area | Result |
|---|---|
| Public crawl (104 pages from /school, /tcps, /) | 0 broken links, 0 non-200 pages, every indexable page has a description and canonical link, no duplicate titles, no images without alt text |
| Permission sweep (53 read endpoints x 11 roles) | No server errors. Every protected endpoint refuses visitors. Role access matches the permission matrix. Finance and super administrator were refused because their accounts require MFA (see "Not tested") |
| CRUD run (53 checks) | 48 passed at first run; the 5 others were wrong test payloads, and 3 of those were re-run correctly and pass (batch status flow, empty batch delete). Course update, reactivate and deactivate need page-supplied tokens, so they were not exercised by script |
| Privacy self-service | Data export, contact update with validation, erasure request, staff view and withdrawal all work. Audit log is readable only by administrators and its hash chain verifies |
| Responsive and dark mode | Dark-mode audit shows 0 contrast failures. Responsive audit: 236 small tap targets on phones (below) and 20 clipped screen-reader labels |
| Production health | Health endpoint ok, notification job ran 10 minutes ago, daily database backups succeeding, certificates valid to January 2027, alert policies and a monthly budget exist |

## CRUD matrix (verified by script)

| Record | Create | Read | Update | Delete | Permission refusals | Notes |
|---|---|---|---|---|---|---|
| Room | yes, duplicate refused | yes | yes | no delete operation | trainer and learner refused | |
| Batch | yes, duplicate code and bad capacity refused | yes | yes | yes when empty; refused when learner records exist | trainer refused | Status flow enforces order (a completed batch cannot be cancelled) |
| Batch member | yes, repeat refused | roster | n/a | remove | | |
| Class session | yes | yes | not exercised | cancel | | |
| Holiday | yes | yes | n/a | yes | | |
| Announcement | yes | yes | no edit, only remove | yes | learner refused | |
| Lead | yes (public), consent and phone validated | yes, counsellor sees assigned only | status, notes, assignment | no delete (by design) | learner refused, counsellor cannot assign | |
| Course registry | yes, duplicate refused | yes | not exercised | yes with typed confirmation; catalogue courses refuse delete | trainer refused | |
| Content version | covered by the existing 641-check suite | | | discard/withdraw | | |
| Uploaded teaching file | yes | yes | no | no | | gap, see M1 |
| Profile and privacy request | export, update, request | yes | update | withdraw | | |

## Findings

### High
- **H1. Production outage on 30 Oct.** From 07:37 to 15:16 UTC (about 7.6 hours) requests to the school and corporate services failed with "billing is disabled for this project" (157 errors) and "instance could not start" (78). Billing is enabled now and the site is healthy. Cause unknown (likely a payment or billing-account issue). Check whether the "site is down" alerts actually reached the owner, confirm the payment method and a second billing administrator, and write a short incident note.
- **H2. Brochure download failed silently on the live site.** The hidden spam-trap field was filled by autofill, so the server replied OK without a link. Fixed and committed (release 92 candidate); not yet deployed.
- **H3. School sitemap omits the programmes list and the public programme page.** 44 URLs, none under /school/programmes. Search engines will not find the one public programme through the sitemap.
- **H4. MFA is not enforced for all admin roles.** In the demo only super administrator and finance have it; institute administrator, administrator and academic head do not. This is a held decision from earlier; it stays high because those roles can edit fees, content and records.

### Medium
- **M1. Teaching files cannot be replaced or removed.** Upload and download exist; there is no delete or replace in the studio or API.
- **M2. No erasure path for enquiry data.** Learners can request erasure; visitors who only submitted an enquiry or brochure request have no stated route, and leads cannot be deleted. Define retention and a manual erasure procedure.
- **M3. placement_outcomes privacy gap** (open from the placement removal): export and erasure do not cover that table.
- **M4. Phone tap targets.** 52 footer links are 36 px high, header buttons are 40 px, and inline text links are 22 to 26 px. Raise footer and header targets to 44 px.
- **M5. Page titles too long for search results.** TCPS course pages run up to 106 characters and the programme page is 79. Aim for 60 or fewer.
- **M6. TCPS dark mode and phone width have not been checked by eye.** The dark-mode script switches the site's own theme setting, and the TCPS site follows the browser setting instead, so TCPS was never covered.
- **M7. Fee figure for the Agentic programme.** The curriculum document says 55,000; the site data holds 45,000 (hidden). Resolved 2026-10-31: the owner confirmed 45,000 is final (kept hidden from the public).
- **M8. Search after the rename.** "genai" no longer matches the Python course by title; add a keyword alias if visitors search that way (not re-tested after the rename).
- **M9. Held enterprise items remain open:** payment gateway (fees and invoices are recorded by staff, not paid online), database high availability, penetration test and accessibility audit budget, Cloud Armor, pilot corporate customer.

### Low
- /learn (the login page) has no heading.
- Announcements can only be removed, not edited. Rooms cannot be deleted.
- The unauthenticated endpoint /api/fees?op=staff-notes returns the public fee list (harmless, but the operation name is misleading).
- 20 screen-reader-only labels are clipped at 360 px (cosmetic for sighted users).

## Not tested (and why)
- Finance and super administrator screens, fee proposals and approvals, invoices, payments and refunds, commercial terms and offers (accounts require MFA codes).
- Online class links and recordings, email, WhatsApp and SMS delivery, file uploads with the virus scanner, and the AI assistant and mock interview (need provider keys or storage not present in the demo).
- Certificate issuing and QR verification beyond the public status check, guardians linking and the parent portal, attendance and roster exports, quiz question edit and archive, assignment review, timetables and batch transfers. The existing automated suite covers part of these; 30 batch and 17 quiz operations have no direct automated test by name.
- Accessibility with a screen reader, load testing, and TCPS on a real phone.

## Suggested order
1. Now: deploy the brochure fix (H2); add programmes to the sitemap (H3); check billing alerts and payment method (H1).
2. Next: footer and header tap targets (M4), shorter titles (M5), TCPS dark and phone check (M6), file delete and replace (M1), enquiry data erasure procedure (M2), confirm the fee (M7).
3. Later: MFA for all admin roles (H4), placement_outcomes (M3), search alias (M8), the held enterprise items (M9), and test the "not tested" list with MFA codes and provider keys.
