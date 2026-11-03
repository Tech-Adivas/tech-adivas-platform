# ADIVAS LMS: product audit (what is missing, what is broken, what to improve)

Date: 2026-10-21. Method: four read-only code audits (public site and admissions; learner portal; trainer and academic; admin, finance and platform). Nothing was run in a browser and no production setting was inspected, so every "unverified" item below needs a quick check. Findings already in `VALIDATION-REPORT.md` (F1 to F25) are not repeated here.

## 1. The five things that matter most
1. **Admissions has no working flow.** The `applications` table is never written by any code. "My day: Applications", Collections "Learners to bill" and the funnel's "approved" count all read it and are always empty. Lead to application to offer to enrolment to invoice does not exist as a flow (enrolment is done by hand).
2. **Learners cannot submit any work.** Written assignments, lab evidence, project uploads and learner file uploads are switched off. The portfolio project has no submission path. The trainer can still "assign written work", and learners get a notification about it that links nowhere (`lib/written-delivery.ts:22`).
3. **Finished back-end features have no screen:** quiz attempt list, item analysis and mark override (`/api/quiz` ops `staff-attempts`, `analytics`, `override`), session reschedule, holiday-conflict check, studio "flag for review".
4. **No CI and little observability.** There is no pipeline that runs tests before a release, no health endpoint, no structured logs or error reporting, no alert if the notification job stops. A restore drill has never been recorded.
5. **Learners are not told when things change or are due.** No notification for class cancel, reschedule, new class or trainer change; no class or deadline reminders; no calendar feed; no SMS or WhatsApp channel (the main channel for fee and class reminders in India).

## 2. Production checks to make now (cheap, high risk if wrong)
- `TRUSTED_PROXY_HOPS` set? If not, every visitor shares one "gateway" bucket and per-IP limits are effectively off (login, enquiry, challenge, verify).
- `CHALLENGE_SECRET` (or `MFA_ENCRYPTION_KEY`) set? If neither, each Cloud Run instance signs Skill Challenge tickets with a different weak random key, so users see random "expired" errors.
- `UPLOAD_SCAN=required` with a scanner? Otherwise staff uploads stay "unscanned" and go to enrolled learners.
- Is the `adivas-school-notify` job actually scheduled? If not, SLA reminders, follow-ups and e-mail retries stop silently.
- Skill Challenge result e-mail from `admin@techadivas.com` (sender delegation untested).

## 3. Bugs found (verified in code unless marked)
**Learner portal**
- Retired-assignment leftovers: dashboard `assignments` and `feedback` hard-coded empty (`lib/learning.ts:276`), reviewed-work notifications for work that cannot be submitted, a large dead legacy portal in `app/learn/page.tsx`.
- Quiz page: autosave failure is silent (learner thinks answers are saved); no leave-page warning; the countdown effect has no dependency list and retries forever on a failed submit.
- Read notifications disappear permanently (no history); announcements card capped at 3 with no "all" page.
- Certificate notification links to `/learn/home`, not the certificates page; revoked certificates still show on the dashboard card.
- Chat bubbles in the tutor and interview screens use hard-coded light colours (night mode); parent view is English only (`T.en` hard-coded) although Tamil strings exist.
- Resume builder cannot be downloaded or printed.
- Completion is honour-system: "mark lesson complete" is one click and self-check answers are not stored, yet certification depends on it.
- Results and Gradebook show the same quiz twice; "Legacy paper" label shown to learners.

**Trainer and academic**
- "Release all results" is one click, irreversible, and releases every batch's attempts.
- A draft quiz's window cannot be edited; if its close date passes in draft it is reset to 0 and an `after_close` quiz then fails with a confusing message.
- Quiz approval is a one-way door (no "send back with reason").
- Import accepts the same question twice in one file; import and bank have no filters beyond week, type, text.
- `exportAttendance` lists withdrawn and transferred learners and cancelled or future classes as "not marked" (misleading for audits and the 75% rule).
- Attendance board keeps completed batches in the low-attendance list; trainer home sorts batches alphabetically by status text (cancelled and completed first); "Up next" can show a cancelled batch.
- `rescheduleSession` refuses holidays and skips the room-capacity and batch-open checks that scheduling has; no screen uses it.
- Trainer analytics and attempt lists are scoped by course, not batch (personal data of other batches).
- Question coverage counts outcomes from the course file's practice questions, not the graded bank; a "thin week" is under 3 questions while a quiz needs 20.
- Tutor reports are visible only to content approvers (trainers never see complaints about their course); AI usage needs audit access that the academic head lacks.
- Announcement removal does not retract notifications already sent; posting to a completed batch is allowed.

**Admin, finance and platform**
- Lead SLA is measured from creation, not assignment; any lead status can move to any other; no first-contact time, lost reason or manager escalation; one reminder only per due date.
- Duplicate open invoices possible under a race (no unique index); invoice amount capped at ₹10 lakh.
- Roles screen text is hand-written, not generated from the role matrix (already out of step for Finance).
- Audit "viewer" is the last 100 rows with no search; audit chain verification loads the whole table.
- `exportLeads` silently truncates at 5,000 rows; admin lists have no pagination (invoices 500).
- CSP allows inline scripts; staff exports and searches are not rate-limited.
- Recruiter applicant list does 2 extra queries per applicant; recruiters are never told about new applicants.
- Public site: Course structured data lacks offers and instances; sitemap has no last-modified; search listbox lacks `aria-activedescendant`; "(proposed)" shown on public course durations.

## 4. What a professional LMS portal still lacks
**Admissions and fees**
- Online application with documents, status tracking and reference number; offer letter and acceptance; waitlist.
- Receipts (PDF, numbered), sequential invoice numbers, due dates, instalment plans, reminders and dunning, GST/tax invoice, concessions and scholarships with approval, ageing report, daybook, reconciliation, student statement, fee history with effective dates, online payment gateway.
- Public: Terms and refund policy page, EMI and scholarship information, next batch dates and seats on course pages, syllabus download, course comparison, reviews and placement proof, confirmation e-mail or WhatsApp to enquirers.

**Learning**
- Lesson-level resume, previous/next, bookmarks and notes, search inside a course, discussion or "ask your trainer", saved practice results feeding recommendations, calendar (.ics) and reminders, installable app (PWA) and low-bandwidth mode, onboarding tour and help centre, language preference beyond school quizzes.
- Merged grades view with per-skill breakdown, "what I need to certify" panel, marksheet PDF; certificate auto-notification when eligible, LinkedIn share.

**Teaching**
- "Needs attention" home for trainers (classes to mark, learners under 75%, unreleased results); class matrix gradebook with export; accommodations (extra time or attempt); substitute trainer and make-up classes; class notes and recordings; version diff, autosave and leave-page warning in the studio; question-bank tagging, cloning and bulk actions; quizzes shorter than 20 questions.

**Operations**
- Counsellor performance report, repeating follow-ups, lead merge and import, call/WhatsApp log; placement outcome report; data-request due dates and overdue flag, consent register, retention schedule and purge job; access review list and admin session list; filterable audit screen; staging gate and restore drill with recorded RPO/RTO.

## 5. Prioritised roadmap (value against effort)
**Quick wins (hours to days)**
1. Stop notifying learners of retired assignments and disable "assign written" until submissions exist.
2. Notify learners and trainer on class cancel, reschedule, new class, trainer change; store the cancel reason.
3. Confirmation dialog and per-assignment scope for "Release all results"; fix `exportAttendance`.
4. Learner "Fees and receipts" page (the API exists; works now that payments are recorded).
5. Notification history and an "all announcements" page.
6. Terms and refund page; `/api/health`; fix certificate notification link; night-mode colours in tutor and interview.
7. Lead hardening: first-contact time, lost reason, allowed status moves, SLA from assignment, manager escalation.
8. Check the five production settings in section 2.

**Medium (1 to 3 weeks each)**
9. Screens for attempt list, item analysis and mark override; quiz send-back with reason; quiz window edit and deadline extension.
10. Trainer "needs attention" home and class matrix gradebook with export.
11. Receipt PDF, invoice and receipt numbering, due dates, student statement; ageing report.
12. Class and deadline reminders, calendar feed, then WhatsApp or SMS.
13. CI (typecheck, unit, e2e, content validation) with a staging gate; structured logs, error reporting and a notification-job heartbeat alert.
14. Audit viewer; data-request deadlines; roles screen generated from the matrix.
15. Resume export; quiz robustness (save-failure state, question palette, leave warning).

**Large**
16. Admissions flow: lead to application to offer to enrolment to invoice (this unblocks "Learners to bill").
17. Learner submissions for labs and project with trainer feedback (or delete the dead code and say so).
18. Instalment plans, reminders and GST tax invoices; PWA and a language layer (Tamil) beyond school quizzes.

## 6. Not verified
No screen was opened in a browser (mobile layout, contrast, PDF rendering). The audits sampled files rather than reading everything; the public-site audit in particular read only the key files. Production settings, scheduler jobs, staging and image scanning were not inspected. Treat every "unverified" item as a question to answer, not a fact.
