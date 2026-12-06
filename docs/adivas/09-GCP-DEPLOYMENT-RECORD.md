# GCP deployment record: 12 October 2026

Project `tech-adivas` (billing enabled), region `asia-south2`. Existing resources from the earlier release were **updated, not recreated**.

## What is live
| Item | Value |
|---|---|
| Cloud Run service | `adivas-education`, revision `adivas-education-00008-cos`, 100% traffic, image `adivas-images/adivas-education:release-20261012-1` (digest `sha256:5e7d28c3...119b`) |
| Access | **Public** at **https://school.techadivas.com** (through the load balancer; Cloud Run ingress is restricted to `internal-and-cloud-load-balancing`, so the run.app address now returns 404 by design). IAP is off and `allUsers` has `run.invoker`. |
| Database | **Cloud SQL `adivas-pg`** (PostgreSQL 18, Enterprise edition, `db-custom-1-3840` = 1 vCPU / 3.75 GB, zonal, 20 GB SSD with auto-grow, daily backups at 02:30 IST kept 14, point-in-time recovery 7 days, deletion protection on, encrypted connections only, no authorised networks, reached only through the Cloud Run connector), database `adivas_education`, app user `adivas_app`, migrator `adivas_migrator` (passwords are version 2 of secrets `adivas-app-db` / `adivas-migration-db`). Moved on 12 Oct 2026 from the free-trial instance `adivas-postgres` (see below). Original notes: Migrations 001-015 applied (hash-checked: 001 matched before applying the rest). `btree_gist` was created once as `postgres` through a SQL import because the migrator role cannot create it. |
| Uploads | Private bucket `gs://tech-adivas-adivas-files` (uniform access, public access prevention), service account `adivas-education` has `objectUser` only |
| New secrets | `adivas-mfa-key` (MFA encryption; never rotate without re-enrolling users), `adivas-notify-cron` (for the delivery endpoint) |
| New env | `PUBLIC_BASE_URL=https://school.techadivas.com`, `STORAGE_PROVIDER=gcs`, `GCS_BUCKET` |
| Pre-release safety copy | `gs://tech-adivas-adivas-files/ops/pre-release-2026-10-12.sql.gz` (SQL export; the instance is a free-trial instance and refuses managed backups) |
| Jobs | `adivas-school-migrate`, `adivas-school-bootstrap`, `adivas-school-smoke` (in-cloud smoke test), `adivas-school-cleanup`, `adivas-school-notify` |
| Scheduler (Asia/Kolkata) | `adivas-school-cleanup-daily` 02:30 runs `adivas-school-cleanup` (expired sessions, rate-limit rows, reset tokens); `adivas-school-notify-hourly` at :10 runs `adivas-school-notify` (email retries, content-review reminders, 90-day purge of tutor conversations and mock interviews). The scheduler uses service account `adivas-scheduler`, which has only `run.invoker` on those two jobs. |

## Verification in the cloud (job `adivas-school-smoke`, same service account, secrets and Cloud SQL socket as the service)
Public pages 200; placements page reads the database; uploads enabled; anonymous notification, studio and delivery endpoints refused (403/403/404); Skill Challenge returns questions; wrong sign-in refused; no fee data in the catalogue; GCS create/read/delete round trip with the service account succeeded.

## Rollback
`gcloud run services update-traffic adivas-education --region asia-south2 --to-revisions adivas-education-00006-g4v=100` (previous code; the schema is additive. Migration 003 moved fees to a new table and zeroed `courses.fee`, so the old revision would show zero fees. The database held 1 administrator and no learners at release time).

## Must be decided before real learners use it
1. ~~Cloud SQL is a free-trial instance~~ **Done:** moved to `adivas-pg` (see the section below). The old trial instance `adivas-postgres` is still running and still holds the pre-cutover data; delete it once you are happy (it has no deletion protection; it expires by itself anyway). Remaining DB decision: zonal (single zone) now; high availability roughly doubles the cost.
   (original note: **Cloud SQL is a free-trial Enterprise Plus instance** (8 vCPU `db-perf-optimized-N-8`, zonal, public IP, plaintext connections allowed, deletion protection off, no backups possible). Trial instances expire; move to a paid Enterprise instance sized for the load, then enable backups, point-in-time recovery and deletion protection.)
2. ~~Public access~~ **Done**, see the next section. Still to do by you: the DNS record.
3. ~~Budget alert~~ **Done:** see the section at the end.
4. Email (Resend) and AI provider keys are not set: reset emails, notification emails, the tutor and mock interview stay off.
5. The engineering (corporate) service was not touched.

## Every release must also update the jobs
The jobs are pinned to an image digest. After building a new image, point all of them at it (`adivas-school-migrate`, `-cleanup`, `-notify`, `-smoke`), run the migrate job, deploy the service with `--no-traffic --tag canary`, run the smoke job **on the same digest** (check the execution's image), then move traffic. Scheduled-notify jobs run `node server.js` beside `gcp/scripts/scheduled-delivery.mjs`, which calls the app's delivery endpoint on localhost with `NOTIFY_CRON_SECRET`, so IAP is never involved. When writing gcloud commands in zsh, write `${job}:run`, not `$job:run` (zsh treats `:r` as a modifier; this produced a broken scheduler URI once).

## Database move (12 Oct 2026, later the same day)
Blue/green, no downtime: created `adivas-pg`; created the roles and grants (`btree_gist`, default privileges for the app role) through a one-off SQL import as `postgres`; ran the migration job against it (schema 001-015, correct ownership); copied the data with `gcp/scripts/copy-database.mjs` from a Cloud Run job (57 tables, 1,359 rows, row counts verified inside one transaction, refuses a non-empty target); ran the in-cloud smoke test against the new database; deployed revision `adivas-education-00014-fit` with the new host and secret version, switched traffic, and re-pointed every job (`migrate`, `cleanup`, `notify`, `bootstrap`, `smoke`) at it. Each of those jobs then ran successfully; no errors in the service log. An on-demand backup of the new instance succeeded.

`adivas_business` (corporate site database) on the old instance had no tables, so it was not recreated; create it, with the `adivas_engineering` user, when the engineering service is deployed.

**Rollback (valid only until real data is written to the new database):** route traffic to revision `adivas-education-00011-bel`, which still points at the old instance and secret version 1. After learners start using the new database, rolling back would lose their data; restore from a backup instead.

The old instance's SQL export copy remains at `gs://tech-adivas-adivas-files/ops/pre-release-2026-10-12.sql.gz`.

## Going public (12 Oct 2026)
- **Before opening** I checked what a stranger would see: security headers present (HSTS, CSP, frame/sniff/referrer/permissions policies), every staff, fee, lead, studio, quiz, ops and placement API refuses anonymous callers (403), a cross-site sign-in POST is refused (403), no fee data in the catalogue, `robots.txt` hides `/admin`, `/learn`, `/passport` and `/api`.
- **Defect found and fixed (release 3):** `robots.txt` and `sitemap.xml` were built into the image as static files containing `http://localhost:3000`. Both are now generated on request from `SITE_URL` (`https://school.techadivas.com`); the smoke test now checks this.
- **Domain `school.techadivas.com`:** Cloud Run domain mappings are not available in this region, so a global HTTPS load balancer was built: static IP `35.241.9.139` (`adivas-lb-ip`), serverless NEG `adivas-neg`, backend `adivas-backend`, URL map `adivas-urlmap`, Google-managed certificate `adivas-cert`, HTTPS proxy and rule `adivas-https` (443), HTTP to HTTPS redirect `adivas-http` (80), and Cloud Armor policy `adivas-edge` (throttle 600 requests per minute per IP, then HTTP 429).
- **You must add one DNS record** at the registrar (Squarespace Domains, which hosts the DNS for `techadivas.com`): type **A**, host `school`, value `35.241.9.139`. The certificate then provisions by itself (usually 10-60 minutes, occasionally up to 24 hours). Until then use the run.app address. Check with `gcloud compute ssl-certificates describe adivas-cert --global --format='value(managed.status)'` (wait for `ACTIVE`).
- **After the certificate is ACTIVE**, restrict Cloud Run to the load balancer so Cloud Armor cannot be bypassed: `gcloud run services update adivas-education --region asia-south2 --ingress internal-and-cloud-load-balancing`. The scheduled jobs and smoke test are unaffected (they run inside the container).
- **Administrator account:** `admin@techadivas.com` exists, has not enrolled an authenticator, and will be forced to at its next sign-in. Sign in once yourself now so nobody else can claim that enrolment.
- **Revert to private:** `gcloud run services update adivas-education --region asia-south2 --iap` and remove the `allUsers` binding.

## Budget alert (12 Oct 2026)
Budget `ADIVAS tech-adivas monthly` on billing account `01626A-54EF0E-6EECF3` (currency INR), scoped to project `tech-adivas`: ₹10,000 per calendar month, alerts at 50%, 80%, 100% and 120% of actual spend and at 100% of forecast spend. Alert emails go to the billing account administrators (currently only `m.achappan@gmail.com`). A budget only alerts; it does **not** stop spending. My estimate of normal cost is roughly ₹7,000-9,000 a month (Cloud SQL about half, then the load balancer, Cloud Armor and Cloud Run), so the 50% and forecast alerts are the early signal. Change it with `gcloud billing budgets update 35be7d35-071f-4158-b7ca-486bb42aa6f2 --billing-account=01626A-54EF0E-6EECF3 --budget-amount=<amount>INR`. The old free-trial instance is not counted while it stays on trial credit.

## Release 5: new UI (12 Oct 2026)
Released through the standard flow (build, jobs updated, migrate, canary, same-digest smoke test, traffic). **Gotcha found:** the deploy silently switched Identity-Aware Proxy back on for the whole service, so the public site showed a Google sign-in page for a few minutes until I ran `gcloud run services update adivas-education --no-iap` again. After every deploy check `gcloud run services describe adivas-education --region asia-south2 --format='value(metadata.annotations)' | tr ',' '\n' | grep iap` prints nothing, and re-run `--no-iap` if it does. Also: the source upload now excludes `.local` (local demo credentials) through `.dockerignore`.

## Domain live and Cloud Run restricted (12 Oct 2026)
The DNS record resolved, the managed certificate became ACTIVE and `https://school.techadivas.com` serves the site. **Defect found:** the first HTTPS requests returned 503 "no healthy upstream" because the original backend service was created with `--protocol=HTTPS`, which gives it a port name that serverless backends reject, so the network endpoint group was never attached (my setup script hid the error). Fixed by creating `adivas-backend-run` (no protocol flag), attaching the endpoint group, applying the Cloud Armor policy and pointing the URL map at it; the old `adivas-backend` is unused and can be deleted. Then Cloud Run ingress was restricted with `--ingress internal-and-cloud-load-balancing`. Scheduled jobs and the smoke test still work (they run inside Google Cloud). To undo: `gcloud run services update adivas-education --region asia-south2 --ingress all`. **Deploys now use `--no-iap`** to stop IAP coming back on.

## Release 6 (12 Oct 2026)
Denser, more premium design: the corporate pages use a dark hero, serif headings (Fraunces, self-hosted at build time), a facts band, hairline-bordered cards, a dark delivery section and a fuller footer; the school home has a dark hero, tighter sections and richer cards. (The corporate website is built into the same image but is not served on this domain: it needs its own service and DNS.)

## Corporate website deployed (12 Oct 2026)
- **Service** `adivas-engineering` (same image, `APP_SURFACE=engineering`), revision `adivas-engineering-00001-tj7`, public through the load balancer only (ingress `internal-and-cloud-load-balancing`, IAP off, `allUsers` invoker), min 0 / max 3 instances, service account `adivas-engineering`.
- **Database:** `adivas_business` on `adivas-pg` with all migrations (job `adivas-corp-migrate`), user `adivas_engineering` (password = version 2 of secret `adivas-engineering-db`, default DML privileges only inside that database). The corporate surface only accepts enquiry POSTs; every other API returns 404, and `/school`, `/learn`, `/admin` redirect to `https://school.techadivas.com`.
- **Load balancer:** endpoint group `adivas-corp-neg`, backend `adivas-corp-backend` (Cloud Armor `adivas-edge`), host rule `corp` sending `techadivas.com` and `www.techadivas.com` to it (everything else goes to the school), managed certificates `adivas-cert-apex` and `adivas-cert-www` (separate so one cannot block the other) attached to `adivas-https-proxy`.
- **Verified in the cloud** (`adivas-corp-smoke` job): pages 200, new design and logo present, redirects to the school site, staff APIs hidden, cross-site enquiry refused, and a real enquiry written to and deleted from the business database. Through the load balancer (`--resolve` test) `techadivas.com` and `www.techadivas.com` return the corporate pages.
- **DNS state at deploy time:** `www` points at the load balancer; the root name `techadivas.com` has the new `35.241.9.139` record AND the old `10.190.0.16` record. The old one must be deleted, then both certificates provision (about an hour). Mail records (Zoho MX/SPF and verification TXT) must not be touched.
- `adivas-backend` (the first, broken backend service) is unused and can be deleted.

## Spacing consistency (release 7)
`app/rhythm.css` gives every public page the same container width and left edge as the header and footer, the same top/bottom page padding (36 px / 64 px), the same section padding (64 px, 44 px on phones), one card gap (20 px) and the same heading and intro margins; narrow reading pages are left-aligned instead of centred; the Skill Challenge question screen no longer has its extra top gap or a question stem touching its options.
