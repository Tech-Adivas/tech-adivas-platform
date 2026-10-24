# 50. Live sessions, option A (Google Meet through Google Calendar)

Status: built locally, not deployed. Migration `063_live_meet.sql` is additive (one check constraint on `module_videos.source` is widened to allow `drive`). Nothing runs against Google until the owner finishes the setup below.

## What it does
1. A trainer (for their own batch), the academic head or an administrator clicks "Create Meet link" on a scheduled class (`op: schedule-meet`, `/api/ops`). The server creates a Google Calendar event on `admin@techadivas.com` with a Meet link, no guests (so nobody is emailed), and stores the link in the class's existing `meeting_url`. The class is tied to a course week (module) with `module_week`.
2. Learners use the existing one-click **Join** (opens 15 minutes before, closes 30 minutes after the class; the link is never in a list). For classes made this way the first Join also records attendance: `present`, or `late` after the first 10 minutes (`attendance.source='join'`). A trainer's own mark is never overwritten. Hand-pasted links keep the old behaviour (a click is only a hint).
3. After class the trainer lists the recordings Google saved in Drive (`recording-candidates`) and attaches one (`attach-recording`). It becomes a **draft** module video (`source='drive'`, `session_id` set) in the class's week. It then follows the normal flow in `lib/video.ts`: send for review, publish by a different academic head or super administrator, retire. Learners see it only when enrolled and the week has opened. Every step is audited (`live-meet-create`, `live-meet-remove`, `live-recording-attach`, `video-*`).
4. Staff can remove the Meet link and calendar event (`remove-meet`), e.g. when a class is cancelled, and see who joined (`session-joins`).

Code: `lib/live-meet.ts`, `lib/online.ts` (attendance on join), `app/api/ops/route.ts`, `app/module-videos.tsx` (a Drive recording shows an "Open the class recording" button; no embedded player, so no CSP change). Tests: `tests/live-meet.test.mjs`.

## What the owner must configure
Credentials never go in code or git. The app reads them from environment variables, which on Cloud Run come from Secret Manager.

1. **Google Cloud project** (the ADIVAS project): enable the **Google Calendar API** and the **Google Drive API** (APIs & Services, Library).
2. **Service account**: create `adivas-live@<project>.iam.gserviceaccount.com`. Create a JSON key for it, put the whole JSON into Secret Manager as `live-google-sa-json`, then delete the downloaded file. (Org policy may block key creation; if so, ask to allow it for this one account.)
3. **Domain-wide delegation**: in the Workspace Admin console (Security, Access and data control, API controls, Domain-wide delegation) add the service account's **client ID** with exactly these scopes:
   - `https://www.googleapis.com/auth/calendar.events`
   - `https://www.googleapis.com/auth/drive.readonly`
4. **Meet recordings**: Meet recording needs a Workspace edition that includes it (Business Standard or above). Recordings are saved in the Drive of the person who starts recording, in "Meet Recordings". The class host should be `admin@techadivas.com`; the simplest rule is that the trainer starts the meeting from the calendar invite owned by that account and records there. If trainers record from their own accounts, share their Meet Recordings folder with `admin@techadivas.com`, otherwise the import cannot see the file. Recordings are matched by the meeting name `ADIVAS <batch code> - <topic>`, which the app sets.
5. **Meet access for learners**: learners are external to the Workspace (personal Gmail or college accounts). In Admin console, Apps, Google Meet, Meet safety settings, allow external participants to join without being invited, or have the host admit them from the lobby. Decide which; the doc cannot choose this for you.
6. **Recording viewing**: a Drive recording opens in Drive for the signed-in Google account. Share the recordings folder with the learner group or with "anyone at the institute", or accept that learners without access will be asked to request it. Embedded playback inside the portal is not built (Drive files cannot be watermarked or tracked like YouTube); if you want it, say so and it becomes a follow-up.
7. **Cloud Run**: mount the secret and set the variables on the web service:
   - `LIVE_GOOGLE_SA_JSON` from Secret Manager `live-google-sa-json` (secret access for the Cloud Run service account)
   - `LIVE_GOOGLE_SUBJECT=admin@techadivas.com` (optional, this is the default)
   - `LIVE_GOOGLE_CALENDAR_ID=primary` (optional)
8. **Release**: apply `063_live_meet.sql` (additive) before deploying the code. Owner approval is required for any production change.

## Behaviour without credentials
- Outside production: an offline stub creates fake meet.google.com codes and one fake recording per class, so tests and local demos need no network.
- In production with no credentials: scheduling is refused with "not set up yet" (HTTP 503). A fake link is never given to learners; staff can still paste a link by hand as before.
- Google errors (not enabled, delegation missing, network) come back as readable 503 messages, never raw Google responses.

## Known limits
- Attendance on join is self-recorded evidence and a convenience; the trainer's mark overrides it.
- Joining depends on Meet admitting the learner (item 5). Join records the click, not that Meet let them in.
- No UI screens were added for scheduling or importing (the polish files were off limits); the operations are in `/api/ops` ready for the batch/timetable screens.
