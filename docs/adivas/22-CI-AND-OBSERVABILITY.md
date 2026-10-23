# CI, monitoring and reminders

## 1. The release gate (CI)
`bash scripts/ci.sh` runs, in order: locked install, typecheck, content validation, all unit tests, the end-to-end suite (fresh throw-away database and a real local server, no cloud access), the production build, and a dependency audit (advisory). It stops at the first failure. About 2 to 3 minutes.

- **Locally:** run it before every release (it is step 1 of `21-DEPLOY-RUNBOOK.md`). `SKIP_INSTALL=1` reuses `node_modules`; `SKIP_E2E=1` and `SKIP_BUILD=1` exist for quick checks but are not for a release.
- **GitHub:** `.github/workflows/ci.yml` runs the same script on every push and pull request (the repository `Tech-Adivas/tech-adivas-platform` already exists). It never deploys.
- **Cloud Build instead of GitHub:** `gcloud builds submit . --config cloudbuild.ci.yaml --region asia-south2`.
- The audit step is advisory so a vulnerability in a library cannot block an urgent fix, but **read it**: on 2026-10-21 it found a critical Next.js advisory (remote code execution in `next/og`) in 16.3.4, which was fixed by upgrading to 16.3.8.

## 2. Health checks (no sign-in, nothing sensitive in the answer)
| URL | Meaning | Fails (503) when |
|---|---|---|
| `/api/health` | the app is running | never (no database call) |
| `/api/health?deep=1` | the database answers | the database does not answer |
| `/api/health?jobs=1` | the database answers and the hourly notification job succeeded in the last 3 hours | the job has not run, failed on its last run, or is older than 3 hours |

The notification job (`adivas-school-notify-hourly`, Cloud Scheduler, at 10 past each hour) writes a heartbeat to `job_heartbeats` after each run. It also sends reminders, SLA and follow-up alerts and retries failed e-mails, so if it stops the school goes quiet; the jobs check is the one to alert on.

### Monitoring to switch on (commands are not run for you)
```bash
# 1. Uptime checks (every 5 minutes) on the school site
gcloud monitoring uptime create adivas-school-live --resource-type=uptime-url --resource-labels=host=school.techadivas.com,project_id=tech-adivas --path=/api/health?deep=1 --period=5 --protocol=https
gcloud monitoring uptime create adivas-school-jobs --resource-type=uptime-url --resource-labels=host=school.techadivas.com,project_id=tech-adivas --path=/api/health?jobs=1 --period=15 --protocol=https
# 2. Alert policies (then add a notification channel with the people who should be told)
#    - Uptime check failing for 10 minutes (both checks)
#    - Log-based alert on severity=ERROR  (filter: resource.type="cloud_run_revision" severity>=ERROR jsonPayload.message="api-error")
#    - Cloud Run 5xx request rate above 2% for 10 minutes
#    - Cloud SQL: CPU above 80% for 15 minutes, and connections above 80% of the limit
```

## 3. Logs
Every log line is one JSON object with `severity` and `message` (`lib/log.ts`). Unexpected failures are logged as `api-error` with a short `ref`, the error name, and the first lines of the stack; the response carries the same `ref`, so a person can quote it. Find one with:
`gcloud logging read 'resource.type="cloud_run_revision" jsonPayload.ref="ABC12345"' --project tech-adivas --limit 5`
Never log passwords, tokens, answers or message bodies.

## 4. Reminders (sent by the hourly job; nobody is told twice)
- a class in the next 24 hours: learners of that batch and the trainer ("Class tomorrow at 6:00 PM: ...");
- a class in the next 90 minutes: "Starting soon";
- a quiz closing within 24 hours: batch members who have not submitted it;
- student work due within 24 hours: learners who have not submitted it (or whose attempt was returned).
They appear in the bell and are e-mailed when the person has e-mail alerts on (the e-mail carries the title and a sign-in link only).

## 5. Calendar feed
Learners and trainers can create a private link (Attendance page for learners, My batches page for trainers) and subscribe in Google Calendar, Apple Calendar or Outlook: classes (cancelled ones are marked), quiz closing times and work due dates. The link holds a secret token stored only as a hash; making a new link, or turning it off, revokes the old one. `GET /api/calendar?token=...` needs no sign-in.

## 6. SMS and WhatsApp reminders (built, switched OFF)
Class, quiz-closing and work-due reminders can also go by SMS and WhatsApp. **Nothing is sent and learners see nothing until you switch it on.** To switch on, set on the education service and the notification job, then deploy a new revision:

| Setting | Meaning |
|---|---|
| `MESSAGING_ENABLED=1` | master switch; anything else means off |
| `SMS_PROVIDER=msg91` (or `log`) | SMS through MSG91 (India). Also `MSG91_AUTHKEY`, `MSG91_TEMPLATE_CLASS`, `MSG91_TEMPLATE_QUIZ`, `MSG91_TEMPLATE_WORK` (the DLT template ids) |
| `WHATSAPP_PROVIDER=cloud` (or `log`) | WhatsApp Business Cloud API. Also `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`; optional `WHATSAPP_TEMPLATE_CLASS` / `_QUIZ` / `_WORK` (defaults `adivas_class_reminder`, `adivas_quiz_reminder`, `adivas_work_reminder`) and `WHATSAPP_LANG` (default `en`) |

`log` writes the message to the log instead of sending it, to try the whole flow (opt-in, queue, quiet hours) before any provider is contracted.

**Before switching on**
1. Register the templates with the provider (WhatsApp templates must be approved by Meta; SMS templates need DLT registration of your entity, sender id and templates). Variables are `{{1}}` = when and `{{2}}` = what, in this order:
   - class: `ADIVAS: Class {{1}}: {{2}}. Join from the Attendance page. Reply STOP to opt out.`
   - quiz: `ADIVAS: Quiz closes {{1}}: {{2}}. Open the Quizzes page. Reply STOP to opt out.`
   - work: `ADIVAS: Work due {{1}}: {{2}}. Open My work to submit. Reply STOP to opt out.`
2. Put the credentials in Secret Manager and reference them from the service (never in the image or the repository).
3. Understand the privacy rules built in: learners opt in themselves on their Profile page (tick a channel, confirm the number and agreement); the number must be a valid Indian mobile on the profile and a changed number needs a new opt-in; turning a channel off always works; messages hold only a name and a time; at most 6 messages a person a day; nothing is sent between 9 pm and 7 am IST (held until morning if the class is still ahead, dropped once it has passed); failed sends are retried 3 times.
4. **Not verified against real providers.** The request formats follow the providers' documentation and are tested with a mocked network; the first real send must be watched. Start with `log`, then one real learner. Phone numbers are confirmed by the learner, not by a one-time code. A reply of STOP is handled by the provider, so also turn the learner's setting off if they ask staff.
