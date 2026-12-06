# 60. Releases 102 to 104 (2026-11-13)

All three went out on the same day from branch `release-102-polish` (cut from `release-96`, which already held the release 97 to 101 work). Each followed the runbook: Cloud SQL backup, Cloud Build from a clean `git archive`, jobs pinned to the new digest, migrations, no-traffic canaries, smoke jobs, then traffic moved one service at a time with approval at every step.

| Release | Image tag | Digest (sha256) | Commit | Migrations | Live revisions after the move | Rollback |
|---|---|---|---|---|---|---|
| 102 | release-20261113-102 | 01009e3afa5344196db7856299840a1a2c8a8bd9395f42d2f464ac9b88223074 | 6eac7cf | 087 | education 00287-zus | education 00285-jen |
| 103 | release-20261113-103 | 0a254561d2fc2be2b73fc5df4b5eab28df64234c30ee0853514ae027e6cc3c98 | 2440dfc | 088 | education 00289-jas | education 00287-zus |
| 104 | release-20261113-104 | d6f393fe49f9fb12f5fe0ea7e4b243dafad3c4ee675c82f98ab0e8e71460e8f8 | d9e71ac | 089 | education 00291-yez, engineering 00172-tig, tcps 00055-rey | education 00289-jas, engineering 00168-wut, tcps 00051-fen |

Backups taken first: "before release-102" (1794575867938), "before release-103" (1794578776941), "before release-104" (1794586817645). The finance service stayed on 00004-w2x throughout. Engineering and TCPS skipped 102 and 103 (canaries only) and moved straight to 104.

## Release 102
Learner Learning Paths hub with Courses and Programmes, slim type and compact cards, learner empty screens, announcement editing, room deletion, TCPS titles within 60 characters, the learner watermark removed (owner decision: remove for all learners), form alignment (certificate search, weekday buttons, finance and filter forms), attendance alert below 75% (learner, parent, trainer, staff), arrival and departure times (migration 087), friendlier trainer marking (one-tap status buttons) and the learner attendance outlook line.

## Release 103
Trainers always see "Take attendance" (greyed with its opening time when more than 6 hours ahead). Early warnings in the hourly notify job (two or more weeks behind, work past its due date, work waiting 3 days or more for a mark) with "oldest N days" on Student work. Learner certificate outlook card. Attendance window: a trainer marks directly from 6 hours before a class to 12 hours after it ends; later marks go to the academic head or super administrator as a request with a reason (migration 088, `lib/ops.ts` `requestAttendanceApproval` and `decideAttendanceRequest`).

## Release 104
- Schedule classes tab (One class, or Repeat weekly for a number of weeks or until a date), a trainer empty-state message saying trainers cannot schedule, plural fixes, and `api(..., {reason: true})` so staff screens see the server's real reason instead of the generic message (`x-show-reason` header honoured by `app/error-shield.tsx` for 400 and 409).
- Attendance extras (migration 089, `lib/attendance-extras.ts`): learner leave requests (until a day after the class; a trainer cannot decide one for a class older than a week), check-in codes (six digits, 15 minutes before to 30 minutes after a class, five tries per learner), institute analytics (batch and trainer comparison, learners below 75%, weekly trend, unmarked classes) and a compliance CSV at `/api/exports?op=attendance-compliance` (batch managers and md, director, manager only, audited).
- Portal design system (`app/styles/portal-theme.css`): space, type, radius and elevation scale, premium light and night modes, `app/skeleton.tsx` loading skeletons on every portal screen, contrast fixes, redesigned learner Next classes card.
- Audit documents 57 (role feature matrix), 58 (functional validation, 30 defects) and 59 (architecture, security and performance, 2 Critical capacity items).

## Checks
Gate on each build: typecheck, content validation, unit tests (1065, 1070, 1083), end-to-end 641 passed with 0 failed, production build. Smoke jobs and the TCPS smoke script passed. Signed-in screens were not checked on the live site (no live login in the session).

## Operational notes
- In zsh, hold job names in an array (`JOBS=(a b c)` and `"${JOBS[@]}"`); a plain string variable does not split and the first update attempt failed harmlessly.
- `gcloud logging read` can hang; wrap it with `perl -e 'alarm 75; exec @ARGV' gcloud logging read ...`.
- `adivas-school-notify` was updated last on release 104. The hourly job (`adivas-school-notify-hourly`, minute 10) runs the early warnings; the first run after release 103 may have sent a burst of "falling behind" alerts (not checked).
- Trainers cannot schedule classes (permission `batches.manage`): the academic head or an administrator uses Batches, Manage, Schedule classes.

## Open items
Owner decisions still held: MFA for admin roles (audit doc 59 H6), payment gateway, organisation and SSO model, enquiry retention period. From doc 58: trainer access to learners by course rather than batch (F-01), certificate attendance check passing with no classes (F-02), certification blocked by quizzes that cannot be taken (F-03), refund and concession limit splitting (F-04), invoice amount revision without approval (F-05). From doc 59: Cloud Run limits and pool size (C1), the hourly job's per-learner queries (C2), missing indexes (H2).
