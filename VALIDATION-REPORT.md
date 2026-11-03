# ADIVAS LMS: validation report (CRUD, approvals, attendance, assessments, access)

Date: 2026-10-21. Scope: the code in ~/dev/adivas-lms as of release 50 (canary, not yet live). **No code was changed.**

## How it was checked
| Method | Result |
|---|---|
| Full end-to-end suite on a throw-away database (`pnpm run e2e`) | **527 passed, 0 failed** |
| Unit tests (`pnpm run test`) | **591 passed, 0 failed** |
| Content validation | 1 failure: `complete-beginner-complete-beginner-office-programme: not a catalogue id` (existing, content-only) |
| Four read-only code audits (approvals/CRUD, attendance, assessments, access/admissions/payments) | 4 reports, findings below |
| My own re-read of the highest-severity claims | **Confirmed** F1, F2, F3, F4 (below). The rest are as reported by the audits (read from code, not executed). |

Passing tests only show what is tested. The audits list where nothing is tested. No scenario below was reproduced against a running system.

## What is sound (verified)
- Answer keys never reach an open attempt; client scores are never accepted; double submit and attempt-limit races are blocked by DB indexes.
- Learner, parent and recruiter reads are scoped to the person (another learner's invoice, attempt or child returns 404).
- Password reset: single use, 30-minute expiry, all sessions ended. Staff e-mail domain rule cannot be bypassed.
- Attendance: trainers can only mark their own batches; duplicates are impossible (primary key); marking a non-member is refused; IST day boundaries are handled correctly.
- Fee proposals: the proposer cannot approve their own proposal (code and database constraint). Certificate PDFs: owner or issuer only.
- Uploads: file-type check, size limits, random names, download as attachment.

## CRUD coverage by entity
| Entity | Create | Read | Update | Delete | Gap |
|---|---|---|---|---|---|
| Studio content versions | yes | yes | draft only | archive | publish race (F2) |
| Questions | yes + import | yes | draft only | archive | cannot return an approved question to draft |
| Quizzes / assignments | yes | yes | draft only | archive / cancel | pool editable under review (F7) |
| Fees / proposals | yes | yes | decide / withdraw | status only | approval race (F1) |
| **Invoices** | yes | yes | **none** | **none** | cannot mark paid, void or correct (F5) |
| Leads | public + staff | yes | status, notes | none | any status to any status; no conversion to learner |
| Batches | yes | yes | yes | hard delete (blocked if attendance) | cancel does not cascade |
| Accounts / roles | yes | yes | yes | deactivate only | orphaned leads and teaching rows |
| Announcements | yes | yes | **none** | soft | no edit |
| Guardians | yes | yes | yes | soft revoke | access not rechecked (F11) |
| Placements | yes | yes | drafts only | partial hard delete | learner dispute deletes without audit |
| Certificates | issue | yes | none | revoke (no UI) | no reissue after revoke; no revoke reason column |
| **Attendance** | mark | yes | overwrite | **none** | corrections unaudited (F6) |

## Findings, by severity

### High
- **F1. Fee approval can apply a fee that was not validly approved** (`lib/fees.ts:55-57`). The approve update is guarded (`WHERE status='pending'`), but the course-fee insert in the same transaction is not, and the row count is never checked. If the proposer withdraws or another approver decides between the read and the write, the course fee is still overwritten. Confirmed in code. Fix: check the first statement's changed-row count and abort.
- **F2. A publish race can leave a course with no live content** (`lib/studio.ts:173-176`). The old live version is archived first; the publish update's row count is not checked. If the approved version is archived or discarded in between, nothing replaces the old one and the course falls back to baseline. Confirmed in code. Fix: check the row count and abort.
- **F3. Institute administrator can take over Finance** (`lib/invite.ts:21-25`, `app/api/auth/route.ts:75-83`). Finance admin is not a protected role; the one-time reset or invite link is returned in the response to the administrator; `admin-reset-mfa` needs only `permissions.grant` and never checks the target's role. Confirmed in code. Note: two-step sign-in is off in production by your decision, so the MFA part is moot today; the password-takeover path is real. Fix: protect finance_admin, check the target role in `admin-reset-mfa`, stop returning the raw link.
- **F4. A learner can start a new attempt on a closed or cancelled quiz** (`lib/quiz.ts:431-441`). An expired in-progress attempt is graded, then the code falls through and creates a new attempt without re-checking the window; the new attempt has no close time. Confirmed by reading. Fix: re-check access after closing the expired attempt.
- **F5. Invoice lifecycle is incomplete** (`lib/fees.ts:108-118`). Nothing can mark an invoice paid, part-paid, cancelled or refunded; a wrong invoice is permanent and blocks re-billing. The Finance screens show Paid/Cancelled filters that can never match. Unverified: whether payments are recorded outside this system.
- **F6. Attendance corrections are silent and unlimited** (`lib/ops.ts:340-346`). Editing overwrites the status; the audit row has no learner, old value, new value or reason; there is no time limit, and attendance feeds certificate eligibility.

### Medium
- F7. A quiz's question pool can be changed while it is under review, then approved unseen (`lib/quiz.ts:231`).
- F8. Quiz approval is not restricted to the academic head (questions and content are); the Questions screen shows "Approve" to admins who then get a refusal (`lib/quiz.ts:306`, `app/api/quiz/route.ts:20`). Existing test treats admin approval as intended: **needs your decision**.
- F9. Certificates: can be issued to someone not enrolled (override reason only); a revoked certificate can never be reissued; revoke records no actor or reason column; the revoke API has no screen.
- F10. Pass/fail rounding differs: the result screen rounds (49.5% shows "Passed" at a 50 mark) but certification uses the exact value, so a learner can see "Passed" and still be refused a certificate. Certification also requires every published graded quiz in the course, even ones never assigned to the learner's batch.
- F11. Parents keep access after a learner moves from school to college (consent is only checked at link time); staff can change a parent's login e-mail with no session end or before/after audit.
- F12. Duplicate notification e-mails are possible: the claim in `lib/notifications.ts:57` is not atomic (the outbox code does it correctly).
- F13. Anyone knowing an e-mail can lock that person out of sign-in for 15 minutes (limit is per e-mail and counts successes).
- F14. Maker-checker compares only the creator: a reviewer who edits and submits someone else's draft can then approve it (questions, studio, placements).
- F15. A reassigned trainer keeps course authority (the teaching row is never removed); trainers can override marks and review work across all batches of their course, not only their own.
- F16. Attendance: an unselected learner defaults to Present and one Save marks the whole class; saving any mark sets the class to "held" with no way back; "Waiting to be marked" forgets classes older than 14 days; "recently marked" can hide classes with unmarked active learners; the 30-day insight uses the marking date, not the class date.
- F17. Certificate attendance check passes when no classes were recorded, and compares the rounded percentage (74.5% passes 75).
- F18. Erasure leaves outbox mails, lead notes, phone-matched leads, answers and batch seats; the export omits leads and files.
- F19. Admissions: no lead-to-learner conversion; `assign enrol` skips capacity and active checks; transfers can overfill a batch under a race; deactivating a learner never frees the seat.
- F20. Mark overrides: original grade not kept (only the new mark), and simultaneous overrides can overwrite each other.
- F21. Legacy lesson route can publish and overwrite lessons without studio review.
- F22. A learner can delete a staff-verified placement record, with no audit.
- F23. Immediate/manual result release shows the answer key while retakes remain; release does not wait for the window to close.
- F24. Public contact form can e-mail attacker-chosen text to any address (readiness interest).
- F25. Deactivating an account leaves its leads, batches and teaching rows assigned to it.

### Low (summary)
Challenge signing key falls back to a random per-process value if neither secret is set (unverified in production); challenge ticket and sign-up token share a key; `GET /api/ops?op=holidays` needs no sign-in; certificate and verify limits share one bucket; lead reassignment sends no notification; excused absences need no reason; the 75% attendance threshold is hard-coded in six places; learner attendance list hides transferred or withdrawn batches; batch cancel does not cascade; no rate limit on quiz save/submit; audit gaps (quiz start, expiry finish, duplicate submit rows); audit-chain verify loads the whole table; stale extra roles reappear after promotion; invite links stay in the outbox; admin-create still returns a temporary password.

## Test gaps (no test found)
The two races (fee decide vs withdraw, publish vs archive); expired attempt on a closed quiz; 49.5% pass boundary; certificate for an unassigned quiz and for a non-enrolled learner; institute admin acting on finance_admin; attendance audit content, late edits and the board's windows; concurrent notification delivery; transfer overfill; guardian access after audience change; trainer reassignment; `addLeadNote`; `/api/academic`, `/api/audit`, `/api/desk`, `/api/question-coverage` (no route-level reference).

## Not verified
Nothing was run against live data. The audits did not read `lib/lms.ts`, `lib/lms-bank.ts`, `app/practice-lab.tsx` or the trainer quiz/gradebook screens in depth. Whether production sets `CHALLENGE_SECRET` and `UPLOAD_SCAN=required` is unknown. Findings marked from the audits (not re-read by me) should be treated as likely, not proven.

## Suggested order if you approve implementation
1. Data-integrity races and approvals: F1, F2, F4, F7, F8 (needs your decision), F14.
2. Access: F3, F13, F15, F11, F24.
3. Attendance and assessment correctness: F6, F16, F17, F10, F20, F23.
4. Process gaps needing your decisions: invoices and payments (F5), certificate revoke/reissue (F9), lead conversion and capacity (F19), erasure scope (F18).
