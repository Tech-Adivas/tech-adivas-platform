# ADIVAS Moodle integration plan

Prepared 11 October 2026. **Moodle is not installed or connected in this release.** The running assessment engine is the custom ADIVAS portal. This document specifies a staged integration; it is not a completed connector or a verified Moodle configuration.

## Architecture and ownership

The recommendation is a separate Moodle service at `learn.techadivas.com`, with the ADIVAS public and admissions website at `school.techadivas.com`. These are proposed addresses, subject to domain ownership and DNS configuration. The engineering website stays at `techadivas.com` with its independent business inbox.

| Application | Owns | Must not contain |
|---|---|---|
| Engineering website | Services and company enquiries | Institute accounts, assessments or course prices |
| ADIVAS website and administration | Public catalogue, admissions, Admin-only prices, account/assignment records, private counselling | Public prices or Student-visible assessment reports |
| Moodle | Approved lessons, course enrolments and weekly attempts after migration | Course prices, payment enrolment, private counselling conclusions in Student-visible content |

Run one active assessment engine per migrated course. Archive existing custom submissions; do not fabricate Moodle attempt histories. Moodle must have a separate database/schema user and its own private file storage. Do not write directly into Moodle database tables from the website.

## Roles people see

| Role | Website and application | Moodle mapping |
|---|---|---|
| Common / public | Course descriptions, topics, duration, sample, guidance and contact; no account | No guest access to private courses |
| Student | Own enrolled courses, released activities, saved drafts and submission receipts; no prices or reports | Restricted Student, enrolled courses only |
| Staff · Teaching | Assigned courses, draft lessons/papers and private weekly reviews; no prices | Course-context teaching profile; restrict report capabilities to assigned courses |
| Staff · Career guidance | Assigned students and private career reviews; no prices | Keep counselling in the scoped ADIVAS application initially; no system-wide Moodle Teacher or Manager grant |
| Admin | Account provisioning, assignments, publication, enquiries, all institute reports and private prices | Restricted operational Manager where sufficient; technical Site administrator reserved for operations |

Teaching and career guidance are responsibilities inside Staff, not extra public account roles. Moodle grants capabilities in contexts; blanket system-wide staff roles would defeat these scopes. Review inherited and overlapping roles. See [roles](https://docs.moodle.org/503/en/Roles_and_permissions), [custom roles](https://docs.moodle.org/503/en/Creating_custom_roles) and [quiz report capability](https://docs.moodle.org/503/en/Capabilities/mod/quiz:viewreports).

The existing application keeps internal database codes `admin`, `trainer`, `counsellor`, `learner` for compatibility. UI roles map to these codes, and the server requires explicit assignments. Existing accounts do not need an unsafe role migration just to change visible names.

## Enforcing receipt-only assessments

Use Deferred feedback. Clear every review option in all three post-attempt windows: immediately after, later while open, and after closed. Do not reveal responses, correctness, maximum marks, marks, feedback or right answers. [Quiz settings](https://docs.moodle.org/503/en/Quiz_settings) govern these review windows.

Permanently hide grade items; do not use a future reveal date. Restrict Student own-grade, hidden-grade, attempt-review, preview, grading and report capabilities, including `mod/quiz:reviewmyattempts`, `moodle/grade:view` and `moodle/grade:viewhidden`. Activity visibility and grade visibility are independent, and new activities need their own checks. See [grade hiding](https://docs.moodle.org/503/en/Grade_hiding) and [attempt review](https://docs.moodle.org/503/en/Capabilities/mod/quiz:reviewmyattempts).

Core settings may satisfy ordinary quizzes after real-role testing. For a stable receipt identifier and consistent policy enforcement, recommend an audited `local_adivas` plugin. Its Student response should contain only permitted receipt fields such as receipt ID, assessment title and submission time. Private report endpoints must validate identity, context and course/student assignment. [External API security](https://moodledev.io/docs/5.3/apis/subsystems/external/security) requires explicit access checks; browser hiding cannot provide authorization.

Before cutover, test quiz summaries, direct review URLs, gradebook, profile/activity reports, completion/pass indicators, exports, notifications, APIs and mobile services. Start with unused/mobile services disabled. Never store private career conclusions in descriptions, forums or Student-visible feedback. The proposed plugin has not been implemented or audited here.

Keep prices in the server-only Admin system. Never synchronize amounts into course metadata, public descriptions or Moodle payment enrolment. [Enrolment on payment](https://docs.moodle.org/503/en/Enrolment_on_payment) presents payment choices to enrollees and conflicts with Admin-only prices.

## Account and enrolment synchronization

1. Admin approves admission and assigns a course. A server-side integration queues account provisioning and manual enrolment.
2. Create or locate the Moodle account using immutable mappings: local account ID ↔ Moodle user ID, local course ID ↔ Moodle course ID. Do not use mutable email as the sole mapping.
3. Use a dedicated limited external service, verifying functions and capabilities in the installed Moodle API documentation. Candidate functions are `core_user_create_users`, `core_user_get_users_by_field`, `enrol_manual_enrol_users` and `enrol_manual_unenrol_users`.
4. Store authorization credentials in Secret Manager. Restrict the authorized integration identity, function list, network access and token lifetime. Never ship tokens to browsers or copy current password hashes into Moodle.
5. Make provisioning and retries idempotent. Reconcile enrolment withdrawals, staff assignment removals, account suspension and failed jobs; log outcomes without passwords or answers. Test revocation against active sessions.
6. Provision a fresh password setup or invitation initially. Students need no Google or ChatGPT account. Use a tested common identity provider only when shared SSO is deliberately implemented in both applications. An ADIVAS session cookie is not Moodle SSO.

See [web services](https://docs.moodle.org/503/en/Using_web_services), [function catalogue](https://docs.moodle.org/dev/Web_service_API_functions) and [OAuth login](https://docs.moodle.org/503/en/OAuth_2_authentication). Automatic account creation must remain disabled until the admissions policy supports it. This synchronization worker and shared SSO are future implementation work.

## GCP hosting recommendation

Official release information currently lists **Moodle 5.3 LTS**, released 5 October 2026, with security support through 1 October 2029. Minimums include 64-bit PHP 8.3, sodium, `max_input_vars >= 5000` and PostgreSQL 17; PHP 8.4 is supported. Select a maintained point release only after checking theme/plugin compatibility. Source: [Moodle 5.3 requirements](https://moodledev.io/general/releases/5.3) and [release lifecycle](https://moodledev.io/general/releases).

Use Compute Engine with Nginx/Apache and PHP-FPM, a separate persistent disk for private `moodledata`, and a separate Cloud SQL PostgreSQL 17 database with private connectivity. Keep the Next.js sites on Cloud Run. This is an initial operational recommendation, not a high-availability design: one Moodle VM remains a failure point. Multiple nodes require designed shared storage, cache/session handling, locking and load tests.

The web root must point to Moodle's `public` directory. Keep `moodledata` outside the web root with restricted permissions. Schedule CLI cron every minute under the application service user and monitor failures. Back up code/plugins, configuration, database and files as a consistent recovery set; test a full restoration. See [installation](https://docs.moodle.org/501/en/Installing_Moodle), [cron](https://docs.moodle.org/501/en/Cron) and [site backup](https://docs.moodle.org/503/en/Site_backup).

The ordinary Cloud Run writable filesystem does not survive instance shutdown. It is unsuitable for persistent `moodledata`. A Moodle Cloud Run deployment needs additional storage/session/locking and external scheduling design; the current Node Docker image cannot run this PHP LMS. See [Cloud Run runtime contract](https://docs.cloud.google.com/run/docs/container-contract) and [Compute Engine persistent disks](https://cloud.google.com/compute/docs/disks/persistent-disks).

## Cutover gates

| Stage | Required evidence before progressing |
|---|---|
| Staging installation | Brand, SMTP/password recovery, privileged MFA, cron, backups and successful restore |
| One-course pilot | Reviewed Computer Fundamentals lessons and bilingual questions; no duplicated active assessment engine |
| Permissions | Separate anonymous, unenrolled Student, enrolled Student, teaching Staff, guidance Staff and Admin accounts; denied direct URLs/API/mobile/report/price access |
| Integration | Provisioning retries, duplicate prevention, suspensions and withdrawn assignments reconciled correctly |
| Acceptance | Keyboard/low-vision/mobile review, concurrent assessment load, independent security review and institute content approval |
| Cutover | Approved courses migrated one at a time; old submissions retained in a restricted archive; documented rollback |

Use [Moodle MFA](https://docs.moodle.org/503/en/Multi-factor_authentication) for privileged identities. Neither the custom portal's current automated checks nor a Moodle installation alone establishes production readiness.
