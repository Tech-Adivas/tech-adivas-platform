# 57. Role and feature matrix (for team sign-off)

Branch: `release-102-polish`. Date: 2026-11-13. Status: draft for sign-off.
Scope: every signed-in role of the ADIVAS LMS. Everything below was read from code; nothing was run. Items I could not settle from code are marked **needs verification**.

Source files: `lib/rbac.ts` (roles, permissions, `roleMatrix`), `lib/nav.ts` (menus, landing pages), `app/staff-shell.tsx` (sidebar and search), `lib/role-descriptions.ts`, every `page.tsx` under `app/admin`, `app/trainer`, `app/learn`, `app/parent`, `app/finance`, every `app/api/**/route.ts` and the `lib/*.ts` they call (where `requirePermission` / `requireAcademicApprover` are checked), `lib/mfa.ts`, `lib/security.ts`, `lib/invite.ts`, `lib/passwords.ts`, `lib/roles.ts`.

## 0. How to read this

- **Deny by default.** Every server action calls `requirePermission()` (`lib/rbac.ts`). Hiding a menu link is never the control (`lib/nav.ts` header comment).
- **Wording map.** Admin = `admin`, `institute_admin`, `super_admin`. Instructor = `trainer`. Student = `learner` (audience `school`, `college` or `professional`). Support / coordinator = `counsellor` (admissions) and `finance_admin` (money).
- **Permissions never combine across roles.** A staff account may hold extra roles (set by a super administrator, `lib/roles.ts`), but acts as one at a time (`switchActiveRole`, `lib/security.ts`).
- **Release switches.** Module videos (`MODULE_VIDEOS_ENABLED`, `lib/features.ts`) and corporate queries (`CORPORATE_QUERIES_VIEWER`, `lib/corporate-queries.ts`) show only when switched on.
- Legend for CRUD cells: C create, R read, U update, D delete/retire. "Own" = limited to the user's own assignment (trainer: courses in `teaching`, batches where `trainer_id` = self; counsellor: leads where `owner_id` = self).

## 1. Permission sets (from `roleMatrix`, `lib/rbac.ts`)

`academic` bundle = questions.write, content.approve, quizzes.manage, quizzes.assign, announcements.post, grades.override, analytics.read, batches.manage, attendance.mark, assignments.manage, assignments.review, progress.read, certificates.issue, guardians.manage, content.edit, content.publish, recommendations.manage, videos.read, videos.write.

| Role | Permissions |
|---|---|
| super_admin | academic bundle + fees.quote, leads.read_all/write/assign, permissions.grant, audit.read + videos.publish, courses.read/write, fees.read/propose/approve, invoices.read_all/write, commercial.read/propose/approve |
| institute_admin, admin | academic bundle + fees.quote, leads.read_all/write/assign, permissions.grant, audit.read (identical sets; `admin` is the legacy owner role) |
| academic_head | academic bundle + videos.publish, courses.read/write, fees.read/propose/approve, commercial.read/propose/approve |
| finance_admin | fees.read/propose/approve/quote, invoices.read_all/write, commercial.read/propose/approve |
| md, director, manager | analytics.read, progress.read, courses.read, leads.read_all (read-only oversight) |
| trainer | questions.write, quizzes.assign, announcements.post, grades.override, analytics.read, attendance.mark, assignments.manage, assignments.review, progress.read, content.edit, videos.read, videos.write (course-scoped to `teaching`) |
| counsellor | leads.read_assigned, leads.write |
| learner, parent | none; access is by own record / verified guardian link |

Extra rules outside `roleMatrix`:
- Question and content approval additionally need `requireAcademicApprover` = academic_head or super_admin (`lib/rbac.ts` `ACADEMIC_APPROVERS`; used in `lib/studio.ts`, `lib/quiz.ts`, `lib/ops.ts`).
- Maker-checker: nobody approves their own fee proposal (`lib/fees.ts`), commercial item (`lib/commercial.ts`), question (`lib/quiz.ts` `reviewQuestion`), quiz (`approveQuiz`), module video (`publishVideo`), application they raised (`decideApplication`).
- `fees.quote` can be granted to one user (`grantable`); the grant function accepts only counsellor or finance_admin targets (`lib/fees.ts` `grantQuotePermission`).
- Account management hierarchy: `mayCreateRole` (`lib/invite.ts`): super_admin and `admin` can manage anyone; institute_admin cannot create or manage admin, institute_admin, super_admin, finance_admin, md, director, manager accounts.
- Company cash flow (`/finance`) is a separate grant table `finance_access` with its own roles md / administration / accountant (`lib/cashflow.ts`), not a school role.

## 2. Sign-in, session and MFA rules (all roles)

| Rule | Value | Source |
|---|---|---|
| Landing page after sign-in | learner `/learn/home`; trainer `/trainer`; parent `/parent`; counsellor `/admin/my-day`; finance `/admin/collections`; academic head `/admin/batches`; every other staff role `/admin` | `lib/nav.ts` `homeFor` |
| Session length | learner and parent 7 days; all staff roles 8 hours; pending MFA session 15 minutes | `lib/security.ts` `sessionTtlMs`; `app/api/portal/route.ts` |
| Staff idle timeout | 60 minutes of inactivity ends a staff session | `lib/security.ts` `STAFF_IDLE_MS` |
| MFA always on | super_admin and finance_admin (authenticator app / TOTP, with recovery codes) | `lib/mfa.ts` `STRONG_SIGNIN_ROLES` |
| MFA switchable | institute_admin, admin, academic_head are required only when env `MFA_REQUIRED=1`; learner, parent, counsellor, trainer, md, director, manager never forced (anyone who enrols is then asked for a code) | `lib/mfa.ts` `mfaRequiredRoles`, `needsMfa` |
| Password length | 8 to 128; super_admin and finance_admin need 12; common passwords refused | `lib/passwords.ts` |
| Account creation | Invite link (72 h, single use); person sets own password. Link is shown on screen only to super_admin / admin or when the target holds no staff authority | `lib/invite.ts` `INVITE_TTL_MS`, `showLink` |
| Authenticator reset | `admin-reset-mfa` needs permissions.grant, cannot reset own, and only super_admin/admin may reset admin or finance accounts | `app/api/auth/route.ts`, `mayCreateRole` |
| Finance site sign-in | Hand-off from school sign-in; requires a `finance_access` grant, verified MFA, active account, no pending password change; 8-hour finance session, 1 hour idle | `app/api/finance-login/route.ts`, `lib/cashflow-auth.ts`, `lib/security.ts` |
| Role switch | Extra roles chosen per sign-in; super_admin cannot be an extra role | `lib/roles.ts` `extraRoleChoices` |
| Retired account type | `recruiter` accounts are refused at login | `app/api/portal/route.ts` |

## 3. Role sections

### 3.1 super_admin (Super administrator)

1. **Purpose:** whole-institute owner: everything an institute administrator does, plus fees, invoices, commercial terms, catalogue editing, video publishing and administrator accounts.
2. **Menu** (`lib/nav.ts` `roleLinks`): the admin list with Catalogue after Content studio, then the finance list, plus the four panel tabs and (when switched on) Corporate queries. `/finance` is also an allowed landing (`safeNext`).

| Module / screen | Route | Can do | Guard | API actions |
|---|---|---|---|---|
| Overview and insights | `/admin` | R institute counts, funnel, attendance, quiz scores | batches.manage | `GET /api/ops?op=insights` |
| Accounts tab | `/admin?tab=accounts` | C invite, U edit/role/audience, activate/deactivate, resend invite, issue reset link, set extra roles (super_admin only) | `isAdminRole` + `mayCreateRole` | `/api/portal` admin-invite, admin-update, admin-toggle, admin-reset, admin-resend-invite, admin-set-roles |
| Access assignments tab | `/admin?tab=assignments` | U enrol learners, assign trainers and counsellors | admin-level (`/api/lms`) | `/api/lms` assign, consent |
| Bulk accounts | `/admin/bulk-accounts` | C CSV invite (dry run, then commit) | admin-level (`lib/bulk-invite.ts`) | `/api/portal` admin-bulk-invite, `?op=bulk-template` |
| Leads | `/admin/leads` | R all, U status/follow-up/notes, assign to counsellor, export CSV, C manual lead | leads.read_all, leads.write, leads.assign | `/api/leads` (create, update, note, assign), `?op=counsellors`, `?op=notes`, `/api/exports?op=leads` |
| Applications | `/admin/admissions` | R, approve/reject, enrol, withdraw | leads.read_all; decide leads.assign; enrol admin-level | `/api/admissions` create, approve, reject, enrol, withdraw |
| Catalogue | `/admin/courses` | R registry, C/U/deactivate/reactivate/D course | courses.read, courses.write | `/api/courses` create, update, deactivate, reactivate, delete |
| Batches, rooms, holidays, timetables | `/admin/batches` | C/U/D batch, status, rooms, holidays, members add/remove/transfer, sessions schedule/cancel/reschedule, timetable rules, online link and recordings | batches.manage (delete batch: admin-level only, `lib/ops.ts:187`) | `/api/ops` create-batch, update-batch, delete-batch, batch-status, create/update/delete-room, set/remove-holiday, add/remove-member, transfer, schedule, cancel-session, reschedule, preview/create/change/end-timetable, set-session-online, schedule-meet, remove-meet, attach-recording |
| Attendance board | `/admin/attendance` | R board, mark, approve late-attendance requests, export CSV | attendance.mark; decide = academic approver | `/api/ops` mark-attendance, decide-attendance-request, `/api/exports?op=attendance` |
| Assessments centre | `/admin/assessments` | R, preview, submit/approve/publish transitions | role- and state-dependent actions (`lib/assessment-centre.ts`) | `/api/academic` |
| Questions and quizzes | `/admin/questions` | C/U/archive questions, bulk import, AI generate, build quizzes, review, release results, override marks | questions.write, quizzes.manage, content.approve (+ academic approver), grades.override | `/api/quiz` (see section 4) |
| Question coverage | `/admin/question-coverage` | R counts per course | content.approve | `GET /api/question-coverage` |
| Gradebook | `/trainer/gradebook` | R per course and learner | progress.read | `/api/academic` |
| Content studio | `/admin/studio` | start/save/submit drafts, review, publish, archive, flag; assign course editors; brochures and teaching files | content.edit; review/publish academic approver; editors courses.write | `/api/studio`, `/api/files` |
| Module videos (flag) | `/admin/videos` | add/edit/reorder/submit/retire, publish or reject others' videos | videos.write; publish videos.publish | `/api/video` |
| Certificates | `/admin/certificates` | check eligibility, issue (with override reason), revoke | certificates.issue | `/api/certs` issue, revoke, `?op=eligibility` |
| Guardians | `/admin/guardians` | C link, U, revoke | guardians.manage | `/api/guardians` link, update, revoke |
| Tutor reports | `/admin/tutor-reports` | R, resolve reports on AI tutor answers | content.approve (all courses) | `/api/tutor` reports, resolve |
| Recommendations | `/admin/recommendations` | R, U scoring weights and on/off | recommendations.manage | `/api/recommendations` |
| AI usage | `/admin/ai-usage` | R usage report | audit.read or content.approve | `GET /api/ai` |
| Ask ADIVAS insights | `/admin/ask-insights` | R | analytics.read or leads.read_all | `GET /api/ask?op=insights` |
| Data requests | `/admin/data-requests` | R, resolve erasure requests; preview and run enquiry erasure | permissions.grant | `/api/profile` resolve-request, enquiry-erasure(-preview), `?op=requests` |
| Audit log | `/admin/audit`, `/admin?tab=audit` | R filter, verify hash chain, export | audit.read | `/api/audit` list, verify, export |
| Private reports | `/admin?tab=reports` | R/review career and weekly reports | admin-level (`/api/lms` report) | `/api/lms?op=report`, review |
| Collections, invoices | `/admin/collections`, `/admin/invoices` | R dues and reports; C/U invoices, payments, refunds, void, replan, revise, bulk; clearances; concessions | invoices.read_all, invoices.write; approve fees.approve | `/api/fees`, `/api/desk` (see section 4) |
| Fees | `/admin/fees` | R schedule, propose, approve/reject, withdraw | fees.read/propose/approve | `/api/fees` propose, decide, withdraw |
| Commercial terms | `/admin/commercial` | C/U items, course terms, propose, approve, retire | commercial.propose/approve | `/api/commercial` |
| Enrolment policy | `/admin/policies` | C/U draft, assign courses, submit, approve, publish; R exceptions | fees.propose / fees.approve / invoices.read_all | `/api/policy` draft, edit, discard, assign, submit, approve, publish |
| Cancellations | `/admin/cancellations` | R requests, review, decide, start and complete refund, close | fees.approve; refund steps invoices.write | `/api/policy` review, decide, refund, refund-done, close |
| Corporate queries (flag) | `/admin/corporate-queries` | R | admin-level and e-mail equals `CORPORATE_QUERIES_VIEWER` | `/api/corporate-queries` |
| Company cash flow | `/finance` | per `finance_access` role (3.9) | `finance_access` row | `/api/cashflow` |

3. **Workflows:** see section 5 (A to G).
4. **Must not:** approve own proposals, quizzes, questions, videos or applications; add super_admin as an extra role; reset own authenticator; edit audit rows (database refuses edits, migration 041 per `lib/rbac.ts`).
5. **MFA:** always (authenticator plus 12-character password).

### 3.2 institute_admin and admin (Administrator)

1. **Purpose:** runs admissions, accounts, batches, attendance, certificates and content workflow; no money, no catalogue editing.
2. **Menu:** Overview, Leads, Applications, Batches, Attendance, Certificates, Guardians, Assessments, Question coverage, Gradebook, Content studio, Module videos (flag), Tutor reports, Recommendations, Bulk accounts, AI usage, Ask ADIVAS insights, Data requests, Audit log, plus tabs Accounts, Access assignments, Private reports, Audit and enquiries, plus Corporate queries (flag). Same screens, routes, guards and API actions as the super_admin rows in 3.1 for these modules.

Differences from super_admin (verified in `roleMatrix` and `lib/nav.ts`):

| Feature | super_admin | institute_admin | admin |
|---|---|---|---|
| Catalogue (`/admin/courses`), course editors | Yes | No (no courses.*) | No |
| Fees, invoices, commercial, policy, cancellations, collections | Yes | No | No |
| Approve questions and course content; send quiz back | Yes | No (not an academic approver) | No |
| Publish module videos | Yes | No (no videos.publish) | No |
| Create/manage admin, finance, md, director, manager accounts | Yes | No (`mayCreateRole`) | Yes (legacy owner) |
| Give extra roles | Yes | No | No (`setExtraRoles` is super_admin only) |
| Delete batch | Yes | Yes | Yes |
| Enrol an approved application | Yes | Yes | Yes |
| Quote approved fee (`fees.quote`) | Yes | Yes | Yes |

3. **Workflows:** section 5 A (admissions to enrolment), B (batch and attendance), C (quiz authoring up to submit), E (certificates), G (accounts and privacy).
4. **Must not:** see or change fees, invoices, commercial terms; edit the catalogue; approve content, questions or videos; manage admin or finance accounts (institute_admin).
5. **MFA:** only when `MFA_REQUIRED=1`; otherwise password only (see C2 in `docs/adivas/56-WALKTHROUGH-GAPS-2026-11-10.md`, held owner decision).

### 3.3 academic_head (Academic head)

1. **Purpose:** owns programmes, assessments and content approval; also co-approves fee changes with Finance.
2. **Menu:** Catalogue, Batches, Attendance, Assessments, Student work, Question coverage, Gradebook, Announcements, Content studio, Module videos (flag), Certificates, Guardians, Tutor reports, Recommendations, AI usage, Ask ADIVAS insights, Fees, Commercial terms.

| Module | Route | Can do | Guard | API |
|---|---|---|---|---|
| Catalogue | `/admin/courses` | R, C/U/deactivate/reactivate/D | courses.read/write | `/api/courses` |
| Batches and timetable | `/admin/batches` | full (not batch delete: admin-level only) | batches.manage | `/api/ops` |
| Attendance | `/admin/attendance` | mark; approve or reject trainers' late requests | attendance.mark, academic approver | `/api/ops` decide-attendance-request |
| Assessments, questions, quizzes | `/admin/assessments`, `/admin/questions` | author, review and approve questions and quizzes, publish quiz, release results, override marks | content.approve + academic approver, quizzes.manage | `/api/quiz`, `/api/academic` |
| Question coverage | `/admin/question-coverage` | R | content.approve | `/api/question-coverage` |
| Student work | `/trainer/work` | set work (batch), review | assignments.manage/review | `/api/work` |
| Gradebook | `/trainer/gradebook` | R | progress.read | `/api/academic` |
| Announcements | `/trainer/announcements` | C/U/D | announcements.post | `/api/announcements` |
| Content studio | `/admin/studio` | draft, submit, review, publish, archive, flag; set course editors | content.edit, academic approver, courses.write | `/api/studio` |
| Module videos (flag) | `/admin/videos` | add, edit, publish others' | videos.write, videos.publish | `/api/video` |
| Certificates | `/admin/certificates` | issue, revoke | certificates.issue | `/api/certs` |
| Guardians | `/admin/guardians` | C/U/revoke | guardians.manage | `/api/guardians` |
| Tutor reports, recommendations, AI usage, ask insights | `/admin/tutor-reports`, `/admin/recommendations`, `/admin/ai-usage`, `/admin/ask-insights` | R/resolve/U weights | content.approve, recommendations.manage, content.approve (usage), analytics.read | `/api/tutor`, `/api/recommendations`, `/api/ai`, `/api/ask` |
| Fees | `/admin/fees` | R, propose, approve/reject Finance's proposals | fees.read/propose/approve | `/api/fees` |
| Commercial terms | `/admin/commercial` | C/U, propose, approve others' | commercial.* | `/api/commercial` |

3. **Workflows:** section 5 B, C, D, E, F.
4. **Must not:** see leads, invoices, payments, audit log or accounts; raise invoices; grant permissions; approve own work.
5. **MFA:** only when `MFA_REQUIRED=1`. Holds fee and course edit rights, so this is the flagged gap (docs 55 H4, 56 C2).

### 3.4 finance_admin (Finance)

1. **Purpose:** fees, invoices, payments, refunds, instalments, commercial terms, enrolment policy and cancellations for the school.
2. **Menu:** Collections, Invoices, Fees, Commercial terms, Enrolment policy, Cancellations; `/finance` landing allowed.

| Module | Route | Can do | Guard | API |
|---|---|---|---|---|
| Collections desk | `/admin/collections` | R dues and receipts overview | invoices.read_all | `GET /api/desk?op=finance` |
| Invoices | `/admin/invoices` | C invoice (single, bulk), record payment, record refund, void, replan, revise amount, request concession, clear pending payments, R collection report, download invoice | invoices.read_all, invoices.write | `/api/fees` create-invoice, bulk-invoice, record-payment, record-refund, void-invoice, replan-invoice, revise-invoice, request-concession, decide-clearance; `?op=dues`, `collection-report`, `agreed-fee`, `choices`, `batches`, `clearances`, `document`; `/api/desk?op=invoices` |
| Concession / refund approval | `/admin/invoices` | approve or reject concessions and refunds raised by someone else | fees.approve | `/api/fees` decide-concession, decide-refund |
| Fees | `/admin/fees` | R, propose, approve or reject academic head's proposals, withdraw own | fees.read/propose/approve | `/api/fees` propose, decide, withdraw |
| Commercial terms | `/admin/commercial` | payment methods, instalment plans, course terms, offers: C/U, propose, approve, retire | commercial.* | `/api/commercial` |
| Enrolment policy | `/admin/policies` | draft, edit, assign, submit, publish; approve (second person) | fees.propose / fees.approve | `/api/policy` |
| Cancellations | `/admin/cancellations` | review, decide, refund steps, close | fees.approve, invoices.write | `/api/policy` review, decide, refund, refund-done, close |
| Staff acknowledgement of policy | within invoices | record parent or learner acknowledgement | invoices.write | `/api/policy` acknowledge |
| Company cash flow | `/finance` | per grant (3.9) | `finance_access` | `/api/cashflow` |

3. **Workflows:** section 5 F (fees and invoicing).
4. **Must not:** see leads, learners' academic records, audit log; edit content or batches; approve own fee proposal; no school-side cash-flow access without a `finance_access` grant.
5. **MFA:** always, 12-character password; Finance site needs verified MFA.

### 3.5 md, director, manager (read-only oversight)

1. **Purpose:** look but do not touch: reports, catalogue and leads.
2. **Menu:** Overview, Leads, Catalogue only.

| Module | Route | Can do | Guard | API |
|---|---|---|---|---|
| Overview | `/admin` | R summary panel | any staff identity; insights need batches.manage | `GET /api/ops?op=insights` (**needs verification**: oversight roles lack `batches.manage`; `app/admin/insights.tsx` shows a denied state on a refusal) |
| Leads | `/admin/leads` | R all leads and notes, export CSV | leads.read_all | `/api/leads`, `/api/exports?op=leads` |
| Catalogue | `/admin/courses` | R only | courses.read | `GET /api/courses?op=list` |

3. **Workflows:** none (read only).
4. **Must not:** write anything. Comment in `lib/rbac.ts`: "cannot edit, approve or see fees". They hold `analytics.read` and `progress.read`, so some read APIs accept them (quiz analytics, learner progress, roster / attendance / results export, ask insights) but no menu item reaches them: **needs verification** whether this API-only reach is intended.
5. **MFA:** not forced.

### 3.6 counsellor (Support / coordinator for admissions)

1. **Purpose:** works the leads assigned to them and raises applications.
2. **Menu:** My day, Leads, Applications.

| Module | Route | Can do | Guard | API |
|---|---|---|---|---|
| My day | `/admin/my-day` | R follow-ups due, new leads with reply deadline | leads.read_assigned (all leads if read_all) | `GET /api/desk?op=counsellor` |
| Leads | `/admin/leads` | R own, U status and next follow-up, add notes, export own CSV, C lead | leads.read_assigned, leads.write | `/api/leads` update, note, create; `/api/exports?op=leads` |
| Applications | `/admin/admissions` | R own, C application, withdraw own | leads.write, leads.read_assigned | `/api/admissions` create, withdraw |

3. **Workflow:** section 5 A (steps 1 to 3).
4. **Must not:** assign leads, approve or reject applications (needs leads.assign), enrol (admin-level), see other counsellors' leads, fees or invoices (unless `fees.quote` is granted, see 6).
5. **MFA:** not forced.

### 3.7 trainer (Instructor)

1. **Purpose:** teaches assigned courses and batches: attendance, work, quizzes assigned to own batches, announcements, draft content.
2. **Menu:** My batches, Attendance, Assessments, Student work, Gradebook, Announcements, Content studio, Module videos (flag), Tutor reports; panel tab Private reports.

| Module | Route | Can do | Guard (scope) | API |
|---|---|---|---|---|
| My batches | `/trainer`, `/trainer/batch/[id]`, `/trainer/learner/[id]` | R own batches, roster, sessions, learner progress; export roster, attendance, results CSV; set batch meeting and session online link | attendance.mark / progress.read; own batch (`b.trainer_id`) | `/api/ops?op=batches,roster,sessions,sheet,learner`, `set-batch-meeting`, `set-session-online`, `/api/exports` |
| Attendance | `/trainer/attendance`, batch page | mark own sessions (within 12 h of class end, 30-day limit otherwise), send late-correction request | attendance.mark; own | `/api/ops` mark-attendance, request-attendance, `?op=attendance-board`, `attendance-requests` |
| Assessments | `/trainer/quizzes` | assign approved quiz to own batch, extend, cancel, release or withdraw results, view results, override marks | quizzes.assign, grades.override, analytics.read; own batches | `/api/quiz` assign-quiz, extend-assignment, cancel-assignment, release, unrelease, override |
| Question drafts | `/admin/questions` (reached through Assessments) | C/U draft questions, submit for review, import, AI generate | questions.write; own course | `/api/quiz` create-question, update-question, submit-question, import-questions, ai-generate |
| Student work | `/trainer/work` | C/U work set for own batch, review learner submissions with feedback | assignments.manage/review; own | `/api/work` create, update, review, `?op=staff,one`; `/api/files` |
| Gradebook | `/trainer/gradebook` | R own courses | progress.read | `/api/academic` |
| Announcements | `/trainer/announcements` | C/U/D to own batch (planned, open or running) | announcements.post | `/api/announcements` post, edit, remove |
| Content studio | `/admin/studio` | start, save, submit drafts for own courses | content.edit; own | `/api/studio` start, save, submit |
| Module videos (flag) | `/admin/videos` | add, edit, order, submit for review, retire; cannot publish | videos.write; own | `/api/video` |
| Tutor reports | `/admin/tutor-reports` | R, resolve reports for own courses | content.edit own courses | `/api/tutor` |
| Private reports | `/admin?tab=reports` | R/review weekly reports of own courses | trainer scope in `/api/lms` | `/api/lms` |
| Online class | batch page | open class link | trainer or admin | `/api/ops` join-session |

3. **Workflows:** section 5 B (attendance), C (quiz assignment), H (module videos).
4. **Must not:** author, approve or publish quizzes (no quizzes.manage / content.approve); approve questions; publish content or videos; issue certificates; manage batches, rooms or members; see other trainers' batches; see leads, fees, accounts.
5. **MFA:** not forced.

### 3.8 learner (Student): audiences college, professional, school

1. **Purpose:** learn, take quizzes, see own results, attendance, fees and certificates.
2. **Menu** (`learnerGroups`): Dashboard, Quizzes, My work, Grades, Attendance, My fees, Certificates, Mock interview, Notifications, My profile. Also reachable: Announcements, course and unit pages, privacy page.

| Module | Route | Can do | Guard | API |
|---|---|---|---|---|
| Dashboard and courses | `/learn/home`, `/learn/course/[id]`, `/learn/unit/[course]/[unit]` | R courses, lessons (only once their week has opened), interactive units; mark lesson, week, answer unit items, self-check, set interests; join online session; withdraw guardian consent (not school) | learner session and enrolment | `/api/learn` dashboard, course, lesson, units, unit, schedule, recommendations, join-session, mark-week, mark-lesson, unit-answer, unit-step, self-check, set-interests, withdraw-guardian |
| Quizzes | `/learn/quiz` | start, save, submit attempt; R own result once released | role learner (`lib/quiz.ts`) | `/api/quiz` start, save, submit, `?op=available,attempts,result` |
| My work | `/learn/work` | R, submit work with files | role learner (`lib/work.ts`) | `/api/work` submit, `?op=mine,one`; `/api/files` |
| Grades | `/learn/gradebook` (`/learn/results` redirects) | R own | role learner | `/api/academic` |
| Attendance | `/learn/attendance` | R own | learner | `GET /api/learn?op=attendance` |
| My fees | `/learn/fees`, `/fee-print` | R invoices, schedule, receipts; request cancellation, withdrawal or batch transfer; reply; acknowledge policy; see policy | learner | `/api/fees?op=my-fees,document`, `/api/policy` request, reply, `?op=my,my-requests,current` |
| Certificates | `/learn/certificates` | R, download PDF, see outlook | owner | `/api/learn?op=certificates,certificate-outlook`, `/api/certs?op=pdf` |
| Mock interview | `/learn/interview` | consent, start, answer, retry, end, delete | learner | `/api/interview` |
| AI tutor | in course pages | ask, clear, report an answer | learner enrolled | `/api/tutor` ask, clear, report |
| Announcements | `/learn/announcements` | R | learner | `/api/announcements` |
| Profile and privacy | `/learn/profile` | U phone and place, export own data, request or withdraw erasure | self | `/api/profile` update-contact, `?op=export`, request-erasure, withdraw-erasure |
| Notifications, reminders, calendar | `/notifications` | R, mark read, e-mail and SMS preferences, calendar feed token | self | `/api/notifications`, `/api/messaging`, `/api/calendar` |

3. **Workflow:** section 5 B, C, E, F.
4. **Must not:** see other learners, correct answers before release, any staff page (`safeNext` limits learner areas to `/learn/*` and `/notifications`); `ContentGuard` is applied to learner pages (`app/staff-shell.tsx`, `app/learn`).
5. **MFA:** not forced; 7-day session.

Audience differences found in code (only these): school audience cannot withdraw guardian consent and the institute changes guardian access (`lib/guardians.ts` `withdrawGuardianConsent`); guardian linking for non-school learners needs the learner's own recorded consent (`createGuardianship`); parent view flags `school: true`; surnames of school learners are shortened in a staff view (`lib/learning.ts:396`); quiz questions have a `tier` (school, college, professional) with Tamil explanations only on the school tier (`lib/quiz.ts`); weekly and career assessments carry `audience` (`/api/lms`). No other navigation or permission difference was found.

### 3.9 parent (Parent / guardian)

1. **Purpose:** read-only view of a linked child.
2. **Menu:** My children, Notifications.

| Module | Route | Can do | Guard | API |
|---|---|---|---|---|
| Children | `/parent` | R linked children | role parent + active guardianship | `GET /api/parent?op=children` |
| Child progress | `/parent/child/[id]` | R attendance, course progress, upcoming and recent classes, assignment status and scores, released results, trainer feedback, certificates, holidays, fees | verified link (`lib/guardians.ts`); other children look "not found" | `GET /api/parent?op=child,fees`, `/fee-print` |
| Notifications | `/notifications` | R, mark read, e-mail preference | self | `/api/notifications` |

3. **Workflow:** created when staff link a guardian (section 5 G).
4. **Must not:** write anything; see submitted work content; see another family's child; see staff areas (`safeNext`: only `/parent`, `/notifications`).
5. **MFA:** not forced; 7-day session.

### 3.10 Company finance grant (not a school role)

`finance_access.role` = md, administration or accountant (`lib/cashflow.ts`). Reads need any grant; writes need md or administration (accountant is read-only); confirming report details is md only (`lib/cashflow-statement.ts:101`). Screens: `/finance` (dashboard, money entries, repeat plans, statement, e-mail review, exports, reconciliation, audit). API `/api/cashflow`. Hidden on `tcps` and `engineering` surfaces. Which school roles carry a grant is data in the database: **needs verification** (not in code).

## 4. API action to permission table (staff mutations)

| Route | Action | Permission (and extra rule) |
|---|---|---|
| `/api/fees` | propose, withdraw | fees.propose |
| | decide, decide-refund, decide-concession | fees.approve (not own) |
| | grant-quote, revoke-quote | permissions.grant (target must be counsellor or finance_admin) |
| | create-invoice, bulk-invoice, record-payment, record-refund, void-invoice, replan-invoice, revise-invoice, request-concession, decide-clearance | invoices.write |
| | GET dues, collection-report | invoices.read_all |
| | GET schedule | fees.read |
| | GET quote | fees.quote or fees.read |
| `/api/commercial` | create, update, terms, propose, retire | commercial.propose |
| | approve | commercial.approve (not own) |
| `/api/policy` | draft, edit, discard, assign, submit | fees.propose |
| | approve, publish | fees.approve |
| | acknowledge, GET exceptions | invoices.write |
| | review, decide, close, adivas-cancel | fees.approve |
| | refund, refund-done | invoices.write |
| | request, reply, GET my | any signed-in user, own invoice |
| `/api/studio` | start, save, submit | content.edit (trainer: own course) |
| | review, publish | content.edit + academic approver |
| | flag, GET due | content.publish |
| | editor, GET editors | courses.write |
| `/api/video` | add, update, reorder, submit, retire, preview | videos.write (trainer: own course) |
| | publish, reject | videos.publish (not own) |
| `/api/quiz` | create-question, update-question, archive-question, submit-question, import-questions, ai-generate | questions.write (trainer: own course) |
| | review-question | content.approve + academic approver (not own) |
| | create-quiz, update-quiz, archive-quiz, set-pool, submit-quiz, withdraw-quiz, publish-quiz | quizzes.manage |
| | approve-quiz | content.approve (not own; **no academic-approver check**, see 7) |
| | send-back-quiz | content.approve + academic approver |
| | assign-quiz, cancel-assignment, extend-assignment, release, unrelease | quizzes.assign (trainer: own batches) |
| | override | grades.override |
| | GET analytics, staff-attempts | analytics.read |
| `/api/ops` | batches, rooms, holidays, members, sessions, timetables | batches.manage |
| | mark-attendance, request-attendance, GET sheet, attendance-board | attendance.mark (trainer: own batches) |
| | decide-attendance-request | attendance.mark + academic approver |
| | GET roster, learner | progress.read (trainer: own) |
| | GET insights | batches.manage |
| | delete-batch | batches.manage + admin-level |
| `/api/certs` | issue, revoke, GET eligibility | certificates.issue |
| `/api/guardians` | link, update, revoke | guardians.manage |
| `/api/leads` | update, note | leads.write (counsellor: own) |
| | assign, GET counsellors | leads.assign |
| `/api/admissions` | create | leads.write |
| | approve, reject | leads.assign (not the application's creator) |
| | enrol | admin-level |
| `/api/courses` | create, update, deactivate, reactivate, delete | courses.write |
| | GET list | courses.read |
| `/api/announcements` | post, edit, remove, GET staff | announcements.post |
| `/api/work` | create, update, GET staff | assignments.manage |
| | review | assignments.review |
| `/api/audit` | list, verify, export | audit.read |
| `/api/profile` | resolve-request, enquiry-erasure(-preview) | permissions.grant |
| `/api/portal` | admin-* | admin-level, plus `mayCreateRole`; admin-set-roles super_admin only |
| `/api/recommendations` | GET, POST | recommendations.manage |
| `/api/question-coverage` | GET | content.approve |
| `/api/ai` | GET | audit.read or content.approve |
| `/api/ask` | GET insights | analytics.read or leads.read_all |
| `/api/outbox` | GET | audit.read |
| `/api/desk` | counsellor | leads.read_assigned or read_all; finance, invoices: invoices.read_all |

## 5. End-to-end workflows

**A. Enquiry to enrolment.** Public enquiry creates a lead (`/api/leads` create) and routes it to the counsellor with fewest open leads (`lib/leads.ts` `routeLead`) -> counsellor follows up (My day, Leads) -> counsellor creates application (`/api/admissions` create, leads.write) -> administrator approves (leads.assign; not the creator) -> administrator enrols into a batch (`enrol`, admin-level; creates learner account and invite) -> finance raises invoice (F) -> learner signs in via invite link. Roles: counsellor, institute_admin/admin/super_admin, finance_admin.

**B. Batch, attendance.** Admin or academic head creates batch and trainer assignment (batches.manage), adds members, builds timetable and sessions -> trainer marks attendance for own sessions (attendance.mark) -> after 12 h the trainer sends a late-correction request -> academic head or super_admin approves or rejects -> learner and parent see attendance. Roles: admin, academic_head, trainer, learner, parent.

**C. Question to quiz to result.** Trainer or academic staff drafts questions (questions.write) -> submits -> academic head or super_admin approves (not own) -> academic staff builds quiz pool, submits -> approver approves -> publish (quizzes.manage) -> trainer assigns to own batch with window (quizzes.assign) -> learner starts, saves, submits -> trainer or academic staff reviews, may override marks (grades.override), releases results -> learner sees result in Grades; parent sees released results. Roles: trainer, academic_head, super_admin, learner, parent.

**D. Course content.** Trainer (own course) or academic staff starts a draft (content.edit) -> submits -> academic head or super_admin reviews and publishes (not for trainers) -> live content overrides files (`lib/studio.ts`).

**E. Certificate.** Eligibility check (`/api/certs?op=eligibility`) -> academic or admin issues, with override reason if the policy is not met (certificates.issue) -> learner downloads PDF; anyone can verify by `/api/certs` public route (**needs verification** of the public verify path) -> revoke with reason.

**F. Fee to payment.** Finance or academic head proposes fee -> the other (or super_admin) approves (not own) -> finance raises invoice with plan and tax (invoices.write) -> payments recorded; clearances decided -> refunds and concessions: raised by one person, approved by another with fees.approve -> learner or parent views invoice. Cancellation: learner requests (`/api/policy` request) -> finance reviews, decides, starts and completes refund, closes.

**G. Accounts and privacy.** Admin invites (72 h link) or bulk imports -> person sets password (staff needing MFA enrol authenticator) -> admin assigns access (enrolments, teaching, counselling) -> guardian linked by academic or admin (guardians.manage; adult learner consent required) -> parent account is created with `audience` college and invited -> learner may request erasure -> admin resolves (permissions.grant) -> audit log records and the hash chain can be verified.

**H. Module videos (flag).** Trainer attaches a YouTube link (preview checks channel) -> submits for review -> academic head or super_admin publishes or rejects (not own) -> learner watches; progress recorded.

## 6. Cross-role matrix

Cells: C create, R read, U update/approve, D delete/revoke/retire; blank = none. Roles: SA super_admin, IA institute_admin/admin, AH academic_head, FN finance_admin, OV md/director/manager, CO counsellor, TR trainer, LR learner, PR parent. "o" = own scope only. Differences between institute_admin and admin are listed in 3.2.

| Feature | SA | IA | AH | FN | OV | CO | TR | LR | PR |
|---|---|---|---|---|---|---|---|---|---|
| Accounts (invite, edit, deactivate) | CRU | CRU (not admin-level roles; `admin` can) | | | | | | | |
| Extra roles | U | | | | | | | | |
| Access assignments (enrol, assign) | U | U | | | | | | | |
| Bulk invite | C | C | | | | | | | |
| Leads | CRU | CRU | | | R | RUo, C | | | |
| Lead assignment | U | U | | | | | | | |
| Lead CSV export | R | R | | | R | Ro | | | |
| Applications | CRU | CRU | | | R | CRo | | | |
| Application approve/reject | U | U | | | | | | | |
| Enrol application | U | U | | | | | | | |
| Catalogue | CRUD | | CRUD | | R | | | | |
| Batches, rooms, holidays, timetables | CRUD | CRUD | CRU (no batch delete) | | | | Ro | | |
| Attendance marking | CU | CU | CU | | | | CUo | R | R |
| Late attendance approval | U | | U | | | | | | |
| Questions (draft) | CRUD | CRUD | CRUD | | | | CRUo | | |
| Question approval | U | | U | | | | | | |
| Quiz authoring and publish | CRUD | CRUD | CRUD | | | | | | |
| Quiz approval | U | U (see 7) | U | | | | | | |
| Quiz assignment, results release | CU | CU | CU | | | | CUo | | |
| Quiz attempts | R | R | R | | | | Ro | CR | R (released) |
| Mark override | U | U | U | | | | Uo | | |
| Student work (set, review) | CRU | CRU | CRU | | | | CRUo | CRU (submit) | R status |
| Gradebook | R | R | R | | | | Ro | Ro | R |
| Announcements | CRUD | CRUD | CRUD | | | | CRUDo | R | |
| Content studio drafts | CRU | CRU | CRU | | | | CRUo | | |
| Content review and publish | U | | U | | | | | | |
| Module videos | CRUD, publish | CRUD | CRUD, publish | | | | CRUDo | R | |
| Certificates | CRD | CRD | CRD | | | | | R | R |
| Guardians | CRUD | CRUD | CRUD | | | | | R (consent withdraw, non-school) | R |
| Tutor reports | RU | RU | RU | | | | RUo | C (report) | |
| Recommendations rules | RU | RU | RU | | | | | R | |
| AI usage report | R | R | R | | | | | | |
| Ask insights | R | R | R | | | | | | |
| Question coverage | R | R | R | | | | | | |
| Fee schedule | R, propose, approve | | R, propose, approve | R, propose, approve | | | | | |
| Fee quote | R | R | | R | | grant only | | | |
| Invoices and payments | CRU | | | CRU | | | | R own | R child |
| Refunds, concessions (approve) | U | | | U | | | | request | |
| Commercial terms | CRU, approve | | CRU, approve | CRU, approve | | | | | |
| Enrolment policy | CRU, approve | | | CRU, approve | | | | R, acknowledge | |
| Cancellations | RU | | | RU | | | | C, R own | |
| Audit log | R | R | | | | | | | |
| Data requests (resolve erasure) | U | U | | | | | | C own | |
| Corporate queries (flag) | R | R | | | | | | | |
| Institute insights | R | R | R | | R (see 3.5) | | | | |
| Private reports | R | R | | | | | Ro | | |
| Mock interview | | | | | | | | CRD | |
| Notifications, preferences | RU | RU | RU | RU | RU | RU | RU | RU | RU |
| Company cash flow (grant) | per grant | | | per grant | | | | | |

## 7. Needs verification and inconsistencies

**Code with no screen found** (searched `app/**/*.tsx`):
1. `/api/fees?op=quote` and `fees.quote` flow, `grant-quote` / `revoke-quote`, `?op=staff-notes`: no page calls them.
2. `/api/outbox` (email delivery status, audit.read): no page calls it.
3. `admin-reset-mfa` in `/api/auth`: no staff screen calls it (accounts tab does not).
4. `admin-create` in `/api/portal`: not called by `accounts-tab.tsx` or `panel.tsx` (they use `admin-invite`).
5. `/api/ops` `create-assignment`, `submit-assignment`, `approve-assignment`, `publish-assignment`, `review`, `assign-written`, `cancel-written`, queue, submission, assignments: the route returns 404 "Written assignments have been retired" (`app/api/ops/route.ts`), yet `app/trainer/assignments/new-assignment.tsx` still posts `create-assignment` (the page `/trainer/assignments` redirects to `/trainer/quizzes`, so the component looks unreachable). The Assessments centre (`lib/assessment-centre.ts`) still lists "written" items and `assessmentTransition` calls written-assignment functions in `lib/learning.ts`. **needs verification**.
6. `/api/gateway/webhook/[provider]`, `/api/brochure`, `/api/verify`, `/api/diagnostic`, `/api/challenge`, `/api/enrol`, `/api/e`, `/api/health`: public or system endpoints; no signed-in role screen (expected).
7. Legacy `/api/portal?op=admin` returns students, enquiries, attempts to `isAdmin()` callers; no current screen uses it (not found in `app/**`). **needs verification**.

**Screens or menus whose permission fits unclearly**
8. md, director, manager: `/admin` loads `GET /api/ops?op=insights`, which needs `batches.manage` they lack. The page handles the refusal (`setDenied`), so the Overview may show a reduced view. **needs verification**.
9. md, director, manager hold `analytics.read` and `progress.read`; several read APIs (quiz analytics, learner progress, roster / attendance / results CSV, ask insights) therefore accept them although no menu item offers these. Intended? **needs verification**.
10. `approveQuiz` (`lib/quiz.ts:349`) checks `content.approve` only. Question review, send-back and content review also require an academic approver. institute_admin and admin hold `content.approve`, so they may be able to approve a quiz that someone else created. The `roleMatrix` comment and `ACADEMIC_APPROVERS` note say approval belongs to the academic head. **needs verification** (possible gap, or deliberate because assessment actions go through `assessmentActions`).
11. institute_admin and admin hold `content.approve`, so they see Question coverage, Tutor reports (all courses) and the review queue even though they cannot approve questions or content (`requireAcademicApprover`). Buttons may show and then refuse. **needs verification** in UI.
12. `fees.quote` is held by institute_admin, admin, super_admin and finance_admin and can be granted to counsellors, but no screen exposes a quote action (item 1).
13. Admin-level roles receive `/admin/ai-usage` through `audit.read`; academic head through `content.approve`. Both pass (`lib/ai-usage.ts`).
14. `/trainer/gradebook`, `/trainer/work`, `/trainer/announcements` appear in the academic head and admin menus under `/trainer/*` paths; guards are permission-based, so they work, but the path prefix is misleading.
15. Staff sidebar `panelTabs` offers Private reports to trainers; the panel also defines a `content` tab for admins and trainers ("Courses and assessments") that is not a sidebar item (reached through the Assessments item via `staffItemActive`).
16. `/learn/finance-verify` (finance hand-off) is reachable by any signed-in role; the finance grant and MFA are re-checked on the finance site (`safeNext`, `lib/cashflow-auth.ts`).
17. MFA: institute_admin, admin and academic_head have fee, course or account power but MFA is off unless `MFA_REQUIRED=1` (held owner decision, docs 55 H4 and 56 C2).
18. Role label text in `lib/role-descriptions.ts` states the legacy `admin` "may manage administrator accounts"; code agrees (`mayCreateRole`), while institute_admin cannot. Consistent, but easy to miss in sign-off.
19. `allRoles` includes only the 12 roles in section 1; the database/login still refers to `recruiter` (refused at login). Confirm no recruiter rows remain in live data. **needs verification** (data, not code).
