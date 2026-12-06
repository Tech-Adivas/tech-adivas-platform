# School deployment: school.techadivas.com

This repository's default branch is `master`. Use `^master$` for the school
Cloud Build trigger. Cloud Run runs the school as `adivas-education` in
Delhi (`asia-south2`). Engineering remains a separate service/database.

These files prepare deployment; committing them does not create GCP resources
or change Squarespace DNS. The first deployment remains private. The pipeline
requires the real Cloud SQL connection and pre-existing database/permissions.

## 1. GCP prerequisites

Use the same GCP project as your engineering deployment. Enable Cloud Run,
Cloud Build, Artifact Registry, Cloud SQL Admin and Secret Manager APIs.

Create or reuse a Docker Artifact Registry repository in `asia-south2`.
The default repository name in the build file is `adivas-images`.

Create runtime service account
`adivas-education@PROJECT_ID.iam.gserviceaccount.com`.
Give it Cloud SQL Client on the project and Secret Manager Secret Accessor on
the single `adivas-app-db` secret. It must not use the engineering database user.

Prepare Cloud SQL PostgreSQL database `adivas_education`, application SQL role
`adivas_app` and migration SQL role `adivas_migrator` using the SQL/proxy
procedure in [DEPLOYMENT.md](DEPLOYMENT.md). Use Delhi for new regional
resources; substitute `asia-south2` for the guide's generic Mumbai examples.
Keep existing valid Cloud SQL connection names unchanged.

Save the matching SQL passwords in Secret Manager:
`adivas-app-db` and `adivas-migration-db`. The application's selected secret
version must be ENABLED and match the `adivas_app` database password.
Do not put passwords or service-account key files in Git.

## 2. Configure the school trigger

Cloud Build -> Triggers -> Create trigger:

| Setting | Value |
| --- | --- |
| Name | `adivas-school-deploy` |
| Event | Push to a branch |
| Repository | `Tech-Adivas/tech-adivas-platform` |
| Branch | `^master$` |
| Configuration type | Cloud Build configuration file (YAML) |
| Configuration location | Repository |
| File | `cloudbuild-school.yaml` |
| Trigger region | Same region as the linked repository connection |

Set these trigger substitutions:

| Name | Value |
| --- | --- |
| `_AR_REPOSITORY` | Existing Docker repository name in `asia-south2` |
| `_CLOUD_SQL_CONNECTION` | Actual `project:region:instance` from Cloud SQL Overview |
| `_DB_PASSWORD_VERSION` | Enabled numeric version of `adivas-app-db`, e.g. `1` |

Choose a dedicated build service account. It needs Artifact Registry Writer on
the selected repository, Logs Writer, Cloud Run deployment permissions, and
Service Account User on the education runtime account. Grant only the source
repository/build-source access required by your existing connection. The runtime
account does not need build or deployment permissions.

Save the trigger and run it on `master`. Use only one deployment trigger for
this service; if you previously used Cloud Run's generated Dockerfile trigger,
replace that trigger's config with this YAML instead of adding a duplicate.

The YAML validates substitutions, builds `Dockerfile.school`, pushes the image,
and deploys a private `adivas-education` revision with the school environment,
Cloud SQL attachment and secret reference. Each build uses its unique Cloud
Build ID as the image tag, including manual source submissions.

## 3. Database migration and first administrator

After the build succeeds, use its exact image for the migration/bootstrap jobs
in [DEPLOYMENT.md](DEPLOYMENT.md). For the school jobs use:

- Region: `asia-south2`.
- Database: `adivas_education`.
- Job SQL user: `adivas_migrator`.
- `PGHOST`: `/cloudsql/ACTUAL_INSTANCE_CONNECTION_NAME`.
- Migration command: `node gcp/scripts/db-job.mjs migrate`.
- Database password: Secret Manager reference to `adivas-migration-db`.
- Dedicated migration service account with Cloud SQL Client and access only to
  its migration/bootstrap secrets.

Confirm migration success and apply the application's table grants from the
guide. Then run `node gcp/scripts/db-job.mjs bootstrap-admin` in a separate job
with `ADMIN_EMAIL` and a Secret Manager `ADMIN_PASSWORD` reference. The initial
password must have 16–128 characters. Sign in at `/learn`, replace the temporary
password, and remove the bootstrap job and its secret-access grant.

The pipeline does not create tables, grant SQL privileges or create an Admin
account. These are required before account/assessment testing.

## 4. Private review

Cloud Run -> adivas-education -> Security -> enable Identity-Aware Proxy.
Complete OAuth setup as requested and give reviewers IAP-secured Web App User
access. Configure IAP on the service only, not also on its load balancer.

Verify that the revision uses the built image, not
`gcr.io/cloudrun/placeholder`. Check `APP_SURFACE=education`,
`SITE_URL=https://school.techadivas.com`, database attachment and secrets.

## 5. Load balancer and Squarespace

Edit the existing global external Application Load Balancer:

1. Add a serverless NEG in `asia-south2` targeting `adivas-education`.
2. Add it to a distinct education backend.
3. Add host rule `school.techadivas.com`, all paths, to that backend.
4. Attach a Google-managed certificate covering `school.techadivas.com` to the
   HTTPS frontend. Keep existing engineering certificates/host rules.
5. Keep the existing reserved global IPv4 `adivas-web-ip` on the frontend.
6. Configure HTTP-to-HTTPS redirection if not already present.

If there is no load balancer yet, create a global external Application Load
Balancer with the same school backend, reserved global IP and HTTPS frontend.
Serverless backends do not use VM health checks.

In Squarespace, open **techadivas.com**, DNS -> DNS Settings -> Custom Records:

| Host | Type | Value | TTL |
| --- | --- | --- | --- |
| `school` | A | Actual numeric reserved `adivas-web-ip` | 4 hours |

Replace only conflicting website records for `school`. Keep engineering
root/www records and Google Workspace MX/SPF/DKIM/DMARC/verification records.
The IP must be attached to the configured load balancer; a reservation by
itself does not route traffic. Wait for DNS and an ACTIVE school certificate.

## 6. Acceptance and public launch

Test at the real hostname: school root -> `/school`, institute sign-in
`/learn`, authorised workspace `/admin`, password changes and secure sessions.
Initialise/review/publish the teaching content before students use it.

Verify Student receipts only, no report/score/answer exposure, assigned Staff
scope, Admin-only prices, and denial of unauthorised direct API calls. Test mobile
and keyboard use, database backup restoration, recovery and expected load.
Privileged MFA/SSO is still required for real institute launch; the current app's
own password login does not implement it.

After acceptance, restrict ingress to Internal and Cloud Load Balancing, turn
off review IAP and allow public website invocation. Students use institute
accounts. Update the deployment pipeline at this point: remove the explicit
`--no-allow-unauthenticated` flag so a later deployment does not revoke the
approved public invocation setting. Preserve the load-balancer-only ingress.

This is the current custom LMS. Moodle is not installed by this pipeline.
