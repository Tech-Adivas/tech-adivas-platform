# Refined brief: enterprise-ready learning portal with module videos and live sessions (2026-10-24)

## Role
Principal cloud architect, LMS product manager and senior full-stack engineer extending the existing ADIVAS LMS (Next.js on Cloud Run, Cloud SQL Postgres, private GCS bucket, role-based access, audit log, studio with maker-checker, batches and sessions) into an enterprise-ready learning portal.

## Goal
Every module (week) of every course can carry pre-recorded videos and can run live sessions, with secure, scalable storage and playback, for classroom, online and corporate learners.

## What exists today (verified in the repo and on GCP)
- Storage: one private GCS bucket (asia-south2, uniform access, public access prevented). The app's storage layer reads and writes whole files in server memory; uploads are capped at 10 MB per file, 25 MB total, document and image types only. Not suitable for video.
- Live classes: trainers paste a meeting link (Meet, Zoom or Teams) per batch or per class; learners join through a time-windowed Join button (15 min before, 30 min after); the trainer pastes a recording link afterwards. No video hosting, no recording ingestion, no in-portal live room.
- No video, transcoding, streaming, captions, watch progress or media access control exists.

## Requirements
1. Pre-recorded video per module: ordered video lessons attached to a course week/module, with title, description, duration, captions (WebVTT), downloadable resources and an optional transcript.
2. Storage and delivery: direct-to-cloud resumable uploads of large files (target up to 4 GB each) from the browser, no file passes through the app server; a separate private media bucket; automatic transcoding to adaptive streaming (HLS 360p/720p/1080p) plus thumbnails; playback with short-lived signed access; lifecycle rules and cost alerts; deletion and erasure support.
3. Access control: only learners with an active enrolment and a released week, the batch trainer and academic staff can play; every play is authorised server-side and audited; no public or guessable URLs; a visible per-learner watermark as a deterrent (full DRM is out of scope unless the owner requires it).
4. Learner experience: module page with player (speed, captions, resume where you left off), next lesson, watch progress that feeds checkpoint release rules, works on phones and slow networks.
5. Authoring: trainers and academic head upload, attach and order videos in the studio; publish through the existing review step; failed transcodes are visible with a retry.
6. Live sessions: schedule per module/batch, calendar invites, a one-click join, attendance from join events, automatic recording that lands in the same module as a video; phase the delivery (see plan).
7. Enterprise readiness: SSO (OIDC/SAML) for corporate cohorts, per-organisation cohorts and reporting, data-protection controls (consent, retention, erasure, export), backups and soft-delete, monitoring and alerting, load and security testing, accessibility (captions, keyboard), SLA-ready operations runbook.

## Constraints
No fabricated stats; owner copy rules apply to public pages (months only, never 'verified', no invented fees). Preserve existing LMS, authentication, assessments and admin. Additive migrations only; approval before any production change; release process as before (gate, backup, canary, smoke, approval).

## Deliverables
Discovery and cost estimate; architecture and security review; phased implementation with tests; operations runbook; admin and trainer guides; list of decisions and approvals needed.
