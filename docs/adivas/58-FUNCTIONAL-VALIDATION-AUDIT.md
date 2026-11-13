# 58. Functional validation audit

Branch `release-102-polish`, read-only review. Each finding was confirmed by reading the code path end to end. Nothing was run against a server or database, so database-side behaviour (constraints, SQL functions) is stated only where the migration was read.

Note on scope: the working tree contained uncommitted changes while this audit ran (`lib/attendance-extras.ts`, `gcp/migrations/089_attendance_leave_checkin.sql`, edits to `app/api/ops/route.ts`, `app/api/learn/route.ts`, the batch and attendance screens). Findings that rest on that work in progress are marked **(WIP)**.

Files read in full: `lib/ops.ts`, `lib/learning.ts`, `lib/work.ts`, `lib/quiz.ts`, `lib/quiz-assign.ts`, `lib/quiz-certification.ts`, `lib/timetable.ts`, `lib/fees.ts` (to line 570), `lib/guardians.ts`, `lib/announcements.ts`, `lib/commercial.ts`, `lib/online.ts`, `lib/attendance-extras.ts`, and the routes `ops`, `learn`, `work`, `certs`, `quiz`, `announcements`, `guardians`, `parent`.

## Summary

| Severity | Count |
|---|---|
| Critical | 0 |
| High | 5 |
| Medium | 16 |
| Low | 9 |

Top five: F-01 (trainer reads any learner on a course they teach), F-02 (certificate attendance check passes with zero classes), F-03 (published but unassignable quizzes block certification for good), F-04 (refund and concession limits bypassed by splitting), F-05 (unpaid invoice can be cut to any amount without approval).

## Static cross-checks that came back clean

- Every `action: '...'` string sent from `app/**/*.tsx` to an `/api/*` route has a handler in that route (script comparing 20+ routes; the 19 apparent misses were `if (action === ...)` handlers, not `case`, and all exist).
- Every `/api/...` URL used by the UI has a route file. Every `href` to an internal page resolves to a page under `app/` (the only non-page targets are `/ai-audit-log-template.md`, which exists in `public/`, and `/api/*` downloads).
- Written assignments are retired consistently: the `ops`, `learn` and `quiz` routes return 404 for those actions.
- CRUD present end to end: announcements (post, edit, remove), rooms (create, edit, retire, delete), holidays (set, remove with archive), batches (create, edit, status, delete with archive), guardianships (link, update, revoke, learner withdraw), quizzes and questions (draft, edit, review, archive), quiz assignments (assign, extend, cancel), work items (create, edit, open, close, archive).

## High

### F-01 Trainer can read any learner enrolled in a course they teach, including other courses' attendance
- `lib/learning.ts:312-330` (`learnerProgressForStaff`), served by `GET /api/ops?op=learner`, used by `app/trainer/learner/[id]/page.tsx`.
- Scope is `JOIN teaching t ON t.course_id=e.course_id AND t.staff_id=?` (line 317): course level, not batch level. Any trainer with a `teaching` row for a course sees name, email, quiz attempts and competencies of every learner in every batch of that course. `attendanceSummary(db, studentId)` on line 320 has no course filter, so it also returns attendance from courses the trainer does not teach.
- `teaching` rows are only ever added when a batch gets a trainer (`lib/ops.ts:133`, `lib/ops.ts:162`); replacing the trainer on a batch never removes the old row, so a former trainer keeps this access. Contrast `batchRoster` and `attendanceSessionSheet`, which correctly scope by `b.trainer_id`.
- Severity: High (personal data, object-level access).
- Fix: scope by `batch_members` joined to `batches.trainer_id = actor.id` (as `reviewsLearner` in `lib/work.ts:26-29` already does), pass `courseIds` into `attendanceSummary`, and delete the `teaching` row when no batch of that course remains for the trainer.

### F-02 Certificate attendance check passes when no class has been recorded
- `lib/learning.ts:344`: `ok: att.percent === null || att.percent >= ATTENDANCE_THRESHOLD`. `percent` is `null` when no counted class exists, so a learner with zero attendance records meets the attendance requirement ("No classes recorded"). The same result is shown to the learner in `myCertificateOutlook` (line 388).
- Combined with F-12 (self-marked weeks) a certificate can be issued without the learner ever attending.
- Severity: High (certificate integrity).
- Fix: treat `null` as not met (or as a separate blocking check for classroom and hybrid batches), keeping online-only courses configurable.

### F-03 Published graded quizzes the learner can never take block certification permanently
- `lib/quiz-certification.ts:10-14` requires a pass in every published quiz of kinds weekly, module_test, mid_course, final for the course, with `blocking: true` (cannot be overridden, `lib/learning.ts:360`).
- Access to those kinds is assignment-only (`lib/quiz.ts:418`, `lib/quiz.ts:432-435`): a quiz with no active assignment to the learner's batch is unavailable, a quiz assigned only to another batch is unavailable, and a quiz whose window closed before the learner joined or took it is unavailable.
- Result: one published but unassigned (or expired, or other-batch) quiz makes the learner permanently ineligible and the override path is refused. Staff must archive the quiz, which `archiveQuiz` (`lib/quiz.ts:291-300`) permits only after cancelling assignments.
- Severity: High (business logic, blocks completion with no recovery path).
- Fix: restrict the requirement to quizzes the learner was assigned (via the learner's batch's `quiz_assignments`, any status) or require by explicit certification policy; make "not assignable to this learner" non-blocking with an override reason.

### F-04 Maker-checker limits for refunds and concessions are bypassed by splitting
- Refunds: `lib/fees.ts:273` posts any refund of at most `REFUND_LIMIT` (5000) at once; no cumulative check per invoice or per day. Repeated refunds of 5000 move any amount without a second approver.
- Concessions: `lib/fees.ts:394` applies up to `CONCESSION_LIMIT` (5000) at once; the database rule (`gcp/migrations/079_invoice_instalments_concessions.sql:53`) only checks each row (`amount <= 5000 OR decided_by <> requested_by`). Manual concessions have no count limit (only offers are limited by `stackable` and `quantity`).
- Severity: High (financial control).
- Fix: compare the sum of non-rejected refunds or concessions on the invoice (plus the new one) with the limit, in both code and the database constraint or function.

### F-05 An unpaid invoice can be reduced to any amount without approval
- `lib/fees.ts:475-482` (`reviseInvoiceAmount`, `paid === 0` branch): only needs `invoices.write` and a 10-character reason, and replaces `amount` and `list_amount` with any positive whole number. This is a discount path that skips the concession limit and approver (F-04's control), and it overwrites `list_amount`, which is the baseline concessions are measured against.
- Related: invoice amount is never compared with the approved course fee (`lib/fees.ts:150-184`; `list_amount` is set to the total entered). An invoice for 1 rupee can be raised for a 100,000-rupee course; only the audit row records `courseFee`.
- Severity: High.
- Fix: for decreases, route through `requestConcession`; on create and revise, require amount to equal the course or agreed fee, or require approval when it is lower.

## Medium

### F-06 Editing a batch's start date does not move its learners' week unlock dates
- `lib/ops.ts:159-165` updates `batches.starts_on` only. Learners' course weeks, lessons, week gating of quizzes and assignments all come from `enrolments.starts` (`lib/learning.ts:20`, `:32`), which `addMember` copies once (`lib/ops.ts:269`) and `transferMember` copies on transfer (`lib/ops.ts:297`). Postponing a batch therefore leaves existing learners on the old schedule (content opens early). Same for re-adding.
- Fix: in `updateBatch`, when `startsOn` changes, update `enrolments.starts` for active members of that batch in the same transaction.

### F-07 `startsOn = 0` (and other absurd dates) accepted for a batch
- `lib/ops.ts:125`: `whole(i.startsOn, 0, 8_000_000_000_000, ...)`. A zero start date makes `reachedWeek` return the last week for every member, opening the entire course at once. Other date fields use the 2020 to 2100 window (`MIN_CLASS_TIME`, `lib/ops.ts:38`).
- Fix: use `MIN_CLASS_TIME` and `MAX_CLASS_TIME`.

### F-08 Raising batch capacity does not re-check the rooms of upcoming classes
- `scheduleSession` and timetable creation refuse a room smaller than the batch (`lib/ops.ts:337`, `lib/timetable.ts:62`), and `updateRoom` refuses seats below a booked batch (`lib/ops.ts:65-66`), but `updateBatch` (`lib/ops.ts:144-169`) accepts a larger capacity without checking the rooms of upcoming scheduled classes.
- Fix: compare the new capacity with `min(rooms.capacity)` of the batch's upcoming scheduled sessions.

### F-09 "Passed" shown to the learner can differ from the certificate pass check
- Learner result and results page round first: `lib/quiz.ts:577` (`percent = Math.round(...)`, `passed: percent >= pass_percent`), `lib/results.ts:10` and `:29`. Certification uses the exact value: `lib/quiz-certification.ts:12` (`100*score/max_score >= pass_percent`). A score of 49.6 percent against a pass mark of 50 shows as passed but fails certification.
- Fix: use one comparison everywhere (exact, or round once and share the helper).

### F-10 Learner "certificate outlook" does not apply the course certification policy
- `lib/learning.ts:384-389` calls `certificateEligibility(db, a.id, c.course_id, now)` with no policy, while staff checks (`app/api/certs/route.ts:15-26`) pass `policyOf(courseId)`. For courses whose content has certification components (and so show the blocking "Replacement certification policy reviewed" check to staff) the learner is told nothing is left (`left: 0`, `eligible: true`) while staff cannot issue.
- Fix: pass the live policy in the `certificate-outlook` operation (`app/api/learn/route.ts`).

### F-11 A certificate can be issued by override to a learner who is not enrolled
- `lib/learning.ts:340` returns the "Enrolled" check without `blocking`, and `issueCertificate` only refuses blocking failures (`:360`). With a 10-character override reason staff can issue a certificate for a course the learner was never in, or withdrew from (the enrolment query requires `active=1`). `issueCertificate` also does not require the course to be active (`:354`).
- Fix: mark the enrolment check `blocking: true` (allow a distinct "completed batch member" path if a withdrawn but completed learner needs one).

### F-12 Weeks can be self-marked complete with no evidence
- `lib/learning.ts:222-235`: for courses without full lessons, `markWeekComplete` only needs the week to be open, and any reached week can be marked regardless of earlier weeks. "All course weeks completed" (`:341`) is then a self-declaration, and for those courses it is satisfied by clicking.
- Fix: require previous weeks, or tie completion to attendance and quiz evidence for that week.

### F-13 Certificates cannot be revoked from the UI, and a revoked certificate can never be reissued
- The `revoke` action exists (`app/api/certs/route.ts`, `lib/learning.ts:370-377`) but nothing in `app/` calls it (`app/admin/certificates/page.tsx` only checks and issues), and staff have no list of issued certificates to act on.
- `certificates` has `UNIQUE(student_id, course_id, kind)` (`gcp/migrations/002_admissions_batches_academics.sql:161-171`) and revoke only sets `revoked_at`, so after a revoke (for example a wrongly issued certificate or a name correction) `issueCertificate` fails with "already issued".
- Fix: add a certificate list with a revoke control; make the unique index partial (`WHERE revoked_at IS NULL`) or add a reissue action.

### F-14 Repeating timetables cannot be changed from the UI
- API action `change-timetable` (`app/api/ops/route.ts`, `lib/timetable.ts:135-157`) is not referenced anywhere in `app/`. `app/admin/batches/timetable-panel.tsx` only previews, creates and ends patterns (lines 57-75), although the file header (line 16) says patterns "can be changed or ended". To change a pattern, staff must end it and create another.
- Fix: add a change form (new weekdays, time, room from a date), or remove the claim.

### F-15 Commercial items have no reject or return-to-draft step
- `lib/commercial.ts:135-170` and `app/api/commercial/route.ts`: states move draft, proposed, approved, retired. A proposed item cannot be edited (`updateItem` requires draft, `:112`) and the approver has no reject action; the only way to turn it down is `retireItem`, which any person with `commercial.propose` may use (including on approved public items), and the proposer gets no reason. The UI has no reject control (`app/admin/commercial/page.tsx`).
- Fix: add a `reject` action (proposed back to draft with a reason, proposer notified) and restrict retiring approved items to approvers.

### F-16 Learner pick-list is capped at 1000 learners
- `lib/ops.ts:577`: `ORDER BY name LIMIT 1000`. The list feeds add-member, guardian linking and the certificate screen (`app/admin/certificates/page.tsx`); learners beyond the first 1000 by name cannot be selected in those screens. The certificate page's "x of y learners" counter also counts the truncated list.
- Fix: server-side search (`?q=`) with a limit.

### F-17 Attendance created by Join, check-in and approved leave does not count until a trainer saves marks **(partly WIP)**
- `lib/online.ts:80` (Meet join), `lib/attendance-extras.ts:125` (check-in) and `:80` (approved leave) insert `attendance` rows while the class is still `scheduled`. `attendanceSummary` counts only sessions with `status='held'` (`lib/ops.ts:536`), and `held` is set only by `markAttendance` (`:426`).
- Side effects: the board (`lib/ops.ts:606-612`) counts those rows as "marked", so a class where every learner joined or checked in drops out of "to mark", stays `scheduled`, and its attendance never reaches any percentage or certificate check. Corrections to such auto rows also demand a 10-character reason because they register as changes (`lib/ops.ts:405-409`).
- Fix: set the session to `held` when the class ends and an auto row exists, or exclude `source IN ('join','checkin','leave')` rows from the "marked" count until confirmed.

### F-18 Approving a leave request can overwrite a mark on a past class, with no time limit **(WIP)**
- `lib/attendance-extras.ts:71-85`: `decideLeave` writes `excused` over any existing mark (including `absent` and `present`) and clears times, with no check on the class date, the 12-hour direct window (`MARK_LATE_MS`) or the 30-day trainer limit that `markAttendance` enforces. A request stays approvable indefinitely, and the audit row records the learner but not the previous status. Excused classes leave the percentage, so this can lift attendance above the minimum.
- Fix: apply the same windows as `markAttendance` (route older classes through the academic head), and record the previous status in the audit detail.

### F-19 Learner shown a submit form for batch work they can no longer submit to
- `lib/work.ts:126` and `:112` treat `completed` batch members as members; `canSubmit` (`:130`) ignores membership; `submitWork` requires `status='active'` (`:159`) and returns "Work not found" (404). A learner whose membership was completed sees an open work item with a submit control that always fails.
- Fix: compute `canSubmit` with the same membership test as `submitWork`.

### F-20 Parent view returns fees although the module states fees are never shown
- `lib/guardians.ts:10-17` (data minimisation: "Never ... fees") versus `childFees` (`:166-171`, `feesOf`), served by `GET /api/parent?op=fees`. For adult learners the consent recorded at linking covers progress sharing only (`:32`). Either the header or the endpoint is wrong; as written an adult learner's guardian can read invoices and receipts.
- Fix: decide the policy, then either remove the endpoint for adult learners (unless consent explicitly covers fees) or correct the header and the consent text.

### F-21 Invoice and fee actions have no operator-facing way to grant fee quote access
- `grant-quote` and `revoke-quote` (`app/api/fees/route.ts:40-41`, `lib/fees.ts:86-100`) have no caller in `app/`, so the documented counsellor fee-quote grant cannot be given or removed from the product. (Finance is being split into its own app; confirm this is not already planned there.)
- Fix: add the control, or drop the actions.

## Low

### F-22 Attendance request decision has no status guard in the final update
- `lib/ops.ts:493` updates the request without `AND status='pending'` after `markAttendance` has already run, so two approvers acting together both pass the earlier check and mark twice (idempotent upsert, but two audit trails and two "approved" notices).

### F-23 Transfer capacity check is not atomic
- `lib/ops.ts:292-293` counts then inserts, unlike `addMember` (`:260`), which counts inside the insert. Two simultaneous transfers can exceed capacity by one.

### F-24 Cancelling a class does not remove its Google Meet event
- `lib/ops.ts:348-357` does not call `removeMeet` (`lib/live-meet.ts:143`), and cancelling a batch (`:211-218`) does the same; calendar events and invites survive. Join is blocked for cancelled classes, so the harm is clutter and confusing invitations.

### F-25 Completing or cancelling a batch leaves members and enrolments active
- `lib/ops.ts:202-225` changes only the batch and (for cancel) future classes. Members stay `active`, so completed batches keep counting seats and learners; learners of a cancelled batch keep an active enrolment (`lib/ops.ts:269`) with no batch. Staff must remove each learner by hand.

### F-26 Quiz edit without `week` resets it to 0
- `lib/quiz.ts:281` passes `week: i.week`, and `cleanQuiz` uses `i.week ?? 0` (`:197`). The comment says omitted fields keep saved values (that is only true for opens and closes), so an update that omits `week` fails for a weekly quiz and, for other kinds with questions already chosen, fails with "Questions are already chosen for this week".

### F-27 Work item week is not bounded by the course length
- `lib/work.ts:45-46` allows week 1 to 104 for any course, whereas `createAssignment` bounded it by `course.weeks` (`lib/learning.ts:43`). A week beyond the course never opens for learners.

### F-28 Screens that hide load errors as "empty"
- `app/admin/batches/timetable-panel.tsx:21` turns a failed timetables or holiday-conflicts request into an empty list (`.catch(() => setRules([]))`), so a server failure reads as "no timetables" and hides the holiday-clash warning.
- `app/policy-requests.tsx:10` does the same for the learner's policy requests.

### F-29 Attendance analytics mix two date windows **(WIP)**
- `lib/attendance-extras.ts:140-145` limits batch percentages to the last `days` days, while the "below minimum" list (`:146-152`) uses all time, so a batch can show a healthy percentage and a long list of learners below the minimum, or the reverse.

### F-30 Retired written-assignment code is course-scoped, not batch-scoped
- `lib/learning.ts:174-186` (`reviewQueue`, `submissionDetail`, `reviewSubmission`) authorise trainers by `teaching` (course) only. The routes now return 404 for them, so there is no live exposure, but re-enabling them would repeat F-01. Remove the dead code or scope it by batch first.

## Notes on areas checked without a defect

- Attendance percentage (`lib/ops.ts:535-541`): (present + late) / (present + late + absent), excused excluded, held classes only. Consistent between learner, trainer, parent and alert code. The 75 percent threshold is repeated as a literal in `lib/ops.ts:633`, `:637` and `lib/learning.ts:325`.
- Quiz attempt limit (`lib/quiz.ts:485-486`): counts every started attempt (including expired and abandoned); one open attempt per learner is enforced by the database; submit is idempotent.
- Holidays: scheduling, rescheduling and timetable expansion all skip or refuse holidays with an explicit make-up confirmation; a holiday added later is listed by `holiday-conflicts`.
- Parent access: every parent read goes through a verified, non-revoked guardianship; ids supplied by the browser are only matched against it.
- Learner access: `learn` operations take the learner from the session; lessons, units and course detail are gated by enrolment and the opened week.
