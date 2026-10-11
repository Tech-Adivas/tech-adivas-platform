# Tech Adivas and ADIVAS LMS — GCP deployment guide

Prepared 11 October 2026 — Responsive spacing and sign-in correction release. This is a deployment package and review release, not a certification of production readiness. No GCP resources have been created or billed.

## What is ready to review

The corporate website is at `/` and `/services`. Education has a separate identity, navigation and journey at `/school`. The authenticated LMS is at `/learn`, and the Admin and Staff dashboard is at `/admin`. The private company inbox is at `/business/enquiries`; institute staff cannot access it.

The catalogue contains **55 paid programmes** from `TCPS_Programme_Fees.xlsx`, version 6, dated 7 October 2026. Included projects are part of their parent programme, not additional courses. Recommended prices are server-only and visible exclusively to Admin. They are absent from public course data and Staff/Student APIs.

The assessment generator prepares **1,174 proposed weekly checkpoints** and three career papers. For calendar planning it assumes four teaching weeks per month and 48 per year; short resume/interview programmes receive a single checkpoint. This is a proposed calendar derived from the short curriculum, not the institute’s approved weekly syllabus. Weekly papers combine shared domain knowledge checks with topic-specific practical evidence and reflection. They need a trainer’s review for level, repetition, technical accuracy and Tamil wording. They are all drafts until an administrator publishes them.

The career survey has 18 original interest items using six RIASEC themes, five digital knowledge scenarios and two written reflections. School, college and professional versions use different context and reflection wording. This is a counselling aid, **not a validated psychometric instrument, aptitude test or prediction of employment**. It does not copy or claim the validation of the O*NET Interest Profiler.

Computer Basics has eight authored lesson drafts. Other courses have weekly assessment drafts and a lesson authoring workflow; a complete lesson/video library for all 55 courses has not been authored. The institute should add and approve the teaching materials.

## Permission model

| Role | Purpose | Assessment access | Course prices |
|---|---|---|---|
| Common / public | Catalogue, topics, duration, sample and enquiries; no account | None | None |
| Student | Own enrolled lessons and released assessments | Submission receipts only | None |
| Staff | Teaching: assigned course drafts/weekly reviews. Career guidance: assigned student career reviews | Assigned scope only; no publication or account management | None |
| Admin | Accounts, assignments, consent, approved publication, enquiries and institute reports | All institute reports | Admin only |

The UI has three account roles. Existing internal `trainer` and `counsellor` codes preserve separate Staff duties; `learner` maps to Student. Common is public information, not an account role. `/school/access` explains this policy and `/learn` is the shared institute sign-in.
A learner gets a receipt after submission. Scores, correct answers, explanations, interest totals, recommendations, submitted responses and staff reviews are not returned to learner APIs. After completion, the draft and question form cannot be reopened. Removing a staff assignment immediately removes report access. Report reads and staff changes are audited.

Profile/role changes revoke sessions. Role changes clear previous enrolments and staff assignments; learner-pathway changes clear consent references.

Staff sessions last eight hours; learner sessions last seven days. Disabling an account or resetting its password revokes its sessions. A temporary password must be replaced before learning or staff access. Password changes also revoke old sessions. Cookies are Secure, HttpOnly and SameSite=Strict. Requests must use the site’s own Origin.

## Recommended GCP architecture

Deploy two services from the same immutable image, with distinct route surfaces, databases and database users:

| Surface | Suggested address, subject to domain ownership | Cloud Run setting | Database permissions |
|---|---|---|---|
| Engineering | `techadivas.com` | `APP_SURFACE=engineering` | Independent `adivas_business` database: business enquiries, company-admin authentication and limits |
| Education/custom LMS | `school.techadivas.com` | `APP_SURFACE=education` | Independent `adivas` database: LMS application tables; no schema changes |
| Migration job | No public address | Job, one task | Schema owner, isolated from web services |

`gcp/proxy.ts.in` becomes `proxy.ts` in the exported app. It sends visitors to the correct business, redirects the education root to `/school`, and blocks LMS API access on the engineering surface. The engineering portal handler accepts business enquiries and company-admin login/logout/password operations only. It rejects learner/institute account management and all LMS APIs. The education surface rejects engineering enquiries and the business inbox. Use separate service accounts, passwords and databases. Never point the engineering service at the education database.

Use Cloud SQL for PostgreSQL, Secret Manager, Artifact Registry, Cloud Build and Cloud Run. Cloud Run’s writable filesystem is ephemeral, so learner data must stay in Cloud SQL. No upload feature is included in this release; add private Cloud Storage with scoped access and malware scanning if uploads are introduced.

The current Sites runtime uses Cloudflare Workers/D1. **Do not upload the Sites build to Cloud Run.** The export replaces the database adapter with PostgreSQL and disables platform-header owner authentication. GCP never trusts `oai-authenticated-user-*` or Cloudflare headers to grant a staff role. The GCP account role is looked up from the database session.

### 1. Prepare the source

Download `adivas-gcp-source.zip`, extract it and work in the extracted folder. It includes the app, PostgreSQL adapter, SQL migration, Dockerfile, deployment jobs and a pinned dependency lockfile. It excludes credentials, learner records, `.env` files, installed dependencies and build caches.

From the original Sites source, reproduce the export with:

```bash
node gcp/export.mjs outputs/gcp-source
cd outputs/gcp-source
pnpm install
pnpm run build
```

Use Node 24 and pnpm 11.25.0. Commit the generated lockfile and use frozen installs for builds. The Docker build uses the included lockfile. Keep source and deployment image versions tied to the reviewed commit.

### 2. Choose a project and enable services

Use Google Cloud Shell, or install and authenticate the Google Cloud CLI. These commands create billable resources when you run them. Set a billing budget and alerts before provisioning. Resource sizing below is an initial configuration, not a capacity or price guarantee.

```bash
export LMS_PROJECT='YOUR_GCP_PROJECT_ID'
export LMS_REGION='asia-south1'
export LMS_SQL='adivas-postgres'
export LMS_REPO='adivas-images'
export LMS_IMAGE="$LMS_REGION-docker.pkg.dev/$LMS_PROJECT/$LMS_REPO/adivas:review-1"
export LMS_EDU_SA="adivas-education@$LMS_PROJECT.iam.gserviceaccount.com"
export LMS_ENG_SA="adivas-engineering@$LMS_PROJECT.iam.gserviceaccount.com"
export LMS_JOB_SA="adivas-migrations@$LMS_PROJECT.iam.gserviceaccount.com"

gcloud config set project "$LMS_PROJECT"
gcloud services enable run.googleapis.com sqladmin.googleapis.com \
  secretmanager.googleapis.com artifactregistry.googleapis.com cloudbuild.googleapis.com

gcloud artifacts repositories create "$LMS_REPO" \
  --repository-format=docker --location="$LMS_REGION"

gcloud iam service-accounts create adivas-education
gcloud iam service-accounts create adivas-engineering
gcloud iam service-accounts create adivas-migrations
```

Grant each runtime account Cloud SQL Client. Grant Secret Accessor on the specific secrets it needs, not across the entire project. Deployment and build operators need their own deployment/build permissions; runtime accounts do not need Owner or Editor.

```bash
for LMS_SA in "$LMS_EDU_SA" "$LMS_ENG_SA" "$LMS_JOB_SA"; do
  gcloud projects add-iam-policy-binding "$LMS_PROJECT" \
    --member="serviceAccount:$LMS_SA" --role=roles/cloudsql.client
done
```

### 3. Create the database and separate users

```bash
gcloud sql instances create "$LMS_SQL" \
  --database-version=POSTGRES_17 --edition=enterprise \
  --region="$LMS_REGION" --cpu=2 --memory=8GiB \
  --availability-type=REGIONAL --storage-size=20 \
  --storage-auto-increase --deletion-protection \
  --backup-start-time=18:30 --retained-backups-count=14 \
  --enable-point-in-time-recovery --retained-transaction-log-days=7 \
  --connector-enforcement=REQUIRED

gcloud sql databases create adivas --instance="$LMS_SQL"
gcloud sql databases create adivas_business --instance="$LMS_SQL"
gcloud sql users set-password postgres --instance="$LMS_SQL" --prompt-for-password

gcloud sql instances describe "$LMS_SQL" --format='value(connectionName)'
export LMS_CONNECTION='COPY_THE_RETURNED_CONNECTION_NAME'
```

The connector-enforced setup has no authorized public client networks. Cloud Run attaches the authenticated Cloud SQL connection. For production private-IP networking, configure your VPC/private service access and Cloud Run VPC egress before changing connectivity; test that path in staging.

As the database owner, connect in Cloud Shell/the Cloud SQL console and create three SQL roles. Enter each password with `psql`’s hidden `\password` prompt; use a password manager. Do not paste passwords into source or a shell history.

```sql
CREATE ROLE adivas_migrator LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE;
\password adivas_migrator
GRANT CONNECT ON DATABASE adivas TO adivas_migrator;
GRANT USAGE, CREATE ON SCHEMA public TO adivas_migrator;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;

CREATE ROLE adivas_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE;
\password adivas_app

CREATE ROLE adivas_engineering LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE;
\password adivas_engineering
REVOKE CONNECT ON DATABASE adivas FROM PUBLIC;
GRANT CONNECT ON DATABASE adivas TO adivas_app;
GRANT USAGE ON SCHEMA public TO adivas_app;

REVOKE CONNECT ON DATABASE adivas_business FROM PUBLIC;
GRANT CONNECT ON DATABASE adivas_business TO adivas_migrator, adivas_engineering;
\connect adivas_business
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO adivas_migrator;
GRANT USAGE ON SCHEMA public TO adivas_engineering;
```

Save the three matching passwords into Secret Manager as `adivas-migration-db`, `adivas-app-db` and `adivas-engineering-db`. Use the console or hidden-input commands. Example for one secret:

```bash
read -rsp 'Education database password: ' LMS_PRIVATE_PASSWORD
printf '%s' "$LMS_PRIVATE_PASSWORD" | \
  gcloud secrets create adivas-app-db --data-file=-
unset LMS_PRIVATE_PASSWORD
```

Repeat for the migration and engineering passwords. Grant each account access only to its matching secret:

```bash
gcloud secrets add-iam-policy-binding adivas-app-db \
  --member="serviceAccount:$LMS_EDU_SA" --role=roles/secretmanager.secretAccessor
gcloud secrets add-iam-policy-binding adivas-engineering-db \
  --member="serviceAccount:$LMS_ENG_SA" --role=roles/secretmanager.secretAccessor
gcloud secrets add-iam-policy-binding adivas-migration-db \
  --member="serviceAccount:$LMS_JOB_SA" --role=roles/secretmanager.secretAccessor
```

### 4. Build the image and run migrations

In the extracted source directory:

```bash
gcloud builds submit --tag="$LMS_IMAGE" .

gcloud run jobs deploy adivas-migrate \
  --image="$LMS_IMAGE" --region="$LMS_REGION" \
  --service-account="$LMS_JOB_SA" \
  --set-cloudsql-instances="$LMS_CONNECTION" \
  --set-env-vars="PGHOST=/cloudsql/$LMS_CONNECTION,PGUSER=adivas_migrator,PGDATABASE=adivas" \
  --set-secrets=PGPASSWORD=adivas-migration-db:1 \
  --command=node --args=gcp/scripts/db-job.mjs,migrate \
  --tasks=1 --max-retries=0

gcloud run jobs execute adivas-migrate --region="$LMS_REGION" --wait

# Override only this execution; keep later migrations aimed at education.
gcloud run jobs execute adivas-migrate --region="$LMS_REGION" \
  --update-env-vars=PGDATABASE=adivas_business --wait
```

The migration job runs in a transaction, takes a PostgreSQL advisory lock and records a checksum. Applied migrations cannot silently change. It creates schema only. Account creation and course initialization happen separately. Web requests never create tables.

After successful migration, connect as `adivas_migrator` (the table owner) and grant the web users their limited table privileges:

```sql
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO adivas_app;
REVOKE ALL ON schema_migrations FROM adivas_app;
ALTER DEFAULT PRIVILEGES FOR ROLE adivas_migrator IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO adivas_app;

-- Switch to the separate company database before granting company permissions.
\connect adivas_business
GRANT SELECT, INSERT ON enquiries TO adivas_engineering;
GRANT SELECT, UPDATE ON students TO adivas_engineering;
GRANT SELECT, INSERT, DELETE ON sessions TO adivas_engineering;
GRANT SELECT, INSERT, UPDATE, DELETE ON limits TO adivas_engineering;
GRANT INSERT ON audit TO adivas_engineering;
```

Keep future migration metadata tables outside the application grants. The engineering user can read/update company-admin accounts and operate their sessions in `adivas_business`. It cannot connect to the education database and receives no grants on assessment definitions, answers or reports. The schema is shared for maintenance, but the business database contains no institute accounts or teaching records.

### 5. Bootstrap the first administrator

Create a strong initial administrator password in Secret Manager as `adivas-initial-admin`. Grant the job service account access to that specific secret for this step. It will be replaced at first login.

```bash
gcloud secrets add-iam-policy-binding adivas-initial-admin \
  --member="serviceAccount:$LMS_JOB_SA" --role=roles/secretmanager.secretAccessor

gcloud run jobs deploy adivas-bootstrap \
  --image="$LMS_IMAGE" --region="$LMS_REGION" \
  --service-account="$LMS_JOB_SA" \
  --set-cloudsql-instances="$LMS_CONNECTION" \
  --set-env-vars="PGHOST=/cloudsql/$LMS_CONNECTION,PGUSER=adivas_migrator,PGDATABASE=adivas,ADMIN_EMAIL=YOUR_ADMIN_EMAIL,ADMIN_NAME=Institute administrator" \
  --set-secrets="PGPASSWORD=adivas-migration-db:1,ADMIN_PASSWORD=adivas-initial-admin:1" \
  --command=node --args=gcp/scripts/db-job.mjs,bootstrap-admin \
  --tasks=1 --max-retries=0

gcloud run jobs execute adivas-bootstrap --region="$LMS_REGION" --wait
```

The job does not print passwords and does not overwrite an existing account. Sign in at `/learn`, replace the temporary password and open `/admin`. Remove the bootstrap job and its secret-access grant after successful setup. Keep the migration account out of the web-service configuration.

Create a different initial password secret `adivas-initial-business-admin` for the company owner, then bootstrap the engineering account in the separate company database:

```bash
gcloud secrets add-iam-policy-binding adivas-initial-business-admin \
  --member="serviceAccount:$LMS_JOB_SA" --role=roles/secretmanager.secretAccessor

gcloud run jobs deploy adivas-business-bootstrap \
  --image="$LMS_IMAGE" --region="$LMS_REGION" \
  --service-account="$LMS_JOB_SA" \
  --set-cloudsql-instances="$LMS_CONNECTION" \
  --set-env-vars="PGHOST=/cloudsql/$LMS_CONNECTION,PGUSER=adivas_migrator,PGDATABASE=adivas_business,ADMIN_EMAIL=YOUR_COMPANY_ADMIN_EMAIL,ADMIN_NAME=Company administrator" \
  --set-secrets="PGPASSWORD=adivas-migration-db:1,ADMIN_PASSWORD=adivas-initial-business-admin:1" \
  --command=node --args=gcp/scripts/db-job.mjs,bootstrap-admin \
  --tasks=1 --max-retries=0

gcloud run jobs execute adivas-business-bootstrap --region="$LMS_REGION" --wait
```

Visit `/business/enquiries` on the engineering service, sign in, replace the temporary password and open the business inbox. Remove that bootstrap job and secret-access grant after setup. Company accounts must be managed by the authorised migration/operations process; the institute account-management screen has no access to them.

### 6. Deploy a restricted staging service

```bash
gcloud run deploy adivas-staging \
  --image="$LMS_IMAGE" --region="$LMS_REGION" \
  --service-account="$LMS_EDU_SA" --execution-environment=gen2 \
  --add-cloudsql-instances="$LMS_CONNECTION" \
  --set-env-vars="APP_SURFACE=all,PGHOST=/cloudsql/$LMS_CONNECTION,PGUSER=adivas_app,PGDATABASE=adivas,PG_POOL_SIZE=5" \
  --set-secrets=PGPASSWORD=adivas-app-db:1 \
  --port=8080 --cpu=1 --memory=1Gi --concurrency=20 \
  --max-instances=3 --no-allow-unauthenticated
```

Use a separate staging database and secrets when actual production data exists. For browser review, enable Cloud Run IAP and grant your reviewer IAP access using Google’s documented setup. Application staff login remains separate from IAP. The first deployment is restricted; do not make it public just to work around a sign-in wall.

At a minimum, test real browser sign-in, Origin/CSRF behaviour on the actual hostname, Secure cookies, password replacement, publishing, course release, draft resume, submission receipts, trainer and counsellor scope, and account disable/reset. Test both narrow and wide screens and keyboard navigation.

### 7. Prepare teaching content in the staff workspace

1. Open **Overview → Initialise catalogue**.
2. Open **Courses & assessments → Prepare weekly drafts for all courses**. This operation is idempotent and keeps existing papers.
3. Review the teaching calendar with the institute. Review individual papers, Tamil wording, expected answers and practical rubrics; save edits.
4. Publish each approved paper. Publication fixes its question version. Use “Make a revised draft” to correct or extend a published paper, then archive the old paper before publishing its replacement. Existing reports retain their original question snapshot and expected answers.
5. Review/publish the eight Computer Basics lessons and author the lessons for other courses.
6. Create Student, Staff and Admin accounts. Choose Teaching or Career guidance for Staff, then assign their courses or students. Share temporary passwords privately.
7. Assign learner course enrolments and start dates; assign trainers to courses and counsellors to learners.
8. For school career assessment, record the approved consent reference and date. Verify the institute’s actual guardian/consent process before collecting minors’ answers.
9. Use synthetic accounts to run a school, college and professional career assessment plus weekly assessment. Confirm that learners see receipts only and that staff reviews never appear in learner responses.

Career paper publication is a content-use decision. It does not validate the survey psychometrically. Counsellors should use goals, circumstances, practical work and discussion alongside descriptive interest totals.

### 8. Set up production domains and separate services

Use an external HTTPS load balancer with serverless NEGs, managed certificates and host routing. This is the recommended route for the Mumbai region and for Cloud Armor; Cloud Run’s direct domain mapping availability is region-dependent.

Route `techadivas.com` to an engineering service and `school.techadivas.com` to the ADIVAS website/custom portal. Reserve `learn.techadivas.com` for the separate Moodle service described below. Confirm ownership and DNS records before configuring certificates. Configure `ENGINEERING_URL` and `EDUCATION_URL` with the final HTTPS origins. Set `SITE_URL` when building/serving metadata for your domain.

Deploy two services using the staging command as a starting point:

| Setting | Engineering | Education |
|---|---|---|
| Service account | `adivas-engineering` | `adivas-education` |
| `APP_SURFACE` | `engineering` | `education` |
| `PGUSER` | `adivas_engineering` | `adivas_app` |
| `PGDATABASE` | `adivas_business` | `adivas` |
| `PGPASSWORD` secret | `adivas-engineering-db:1` | `adivas-app-db:1` |
| `ENGINEERING_URL` | Final engineering HTTPS origin | Final engineering HTTPS origin |
| `EDUCATION_URL` | Final education HTTPS origin | Final education HTTPS origin |
| Ingress | `internal-and-cloud-load-balancing` | `internal-and-cloud-load-balancing` |

Public access at the load balancer is required for a public marketing page and learner login. Change the Cloud Run invoker policy deliberately after staging passes; the application still checks every LMS request. Keep staging restricted. Restrict direct service ingress to the load balancer so traffic cannot bypass Cloud Armor.

Add Cloud Armor controls for request size and abusive login traffic. The GCP application uses a shared gateway quota (300 login attempts per 15 minutes and 100 enquiries per hour per surface), plus ten login attempts per account per 15 minutes. Client-supplied forwarding headers cannot vary that quota. Cloud Armor must provide trusted per-IP abuse controls. Tune these limits against expected class sizes in staging. The application does not treat forwarding headers as user identity.

Choose maximum instances and pool size together. With three instances and five pooled connections, one service can use about 15 database connections; during revision overlap and with multiple services/jobs the total is higher. Measure this against Cloud SQL’s actual connection capacity. Configure alerts for HTTP errors, latency, CPU/memory, failed logins, DB connections and storage. Pin production deployment by image digest and keep the previous verified revision available for rollback.

### 9. Operations and launch gates

- Test an encrypted backup restore and point-in-time recovery to an isolated database. Verify account counts, submissions and private access before calling the recovery plan complete. PITR creates a separate instance; switching traffic requires a controlled connection change.
- Approve a written learner-data retention/deletion policy and implement it. This release cleans up expired sessions and old rate-limit records only; it does not automatically delete learner records or assessment reports. Schedule `db-job.mjs cleanup` through a Cloud Run job/Cloud Scheduler if desired.
- Add staff MFA/SSO before a real institute launch. The present independent account login is password-based; MFA and recovery-factor management are not implemented. Do not treat IAP on staging as learner or staff MFA in a public production service.
- Complete browser/accessibility review, load tests at expected class sizes, PostgreSQL adapter/Cloud SQL end-to-end tests, external security review, and recovery exercises. Approve the content with trainers and the guidance method with counsellors.
- Assign an owner for business enquiries at `/business/enquiries` and institute enquiries in `/admin`, and approve account recovery procedures. Messages are stored for review; no email/SMS delivery is configured.
- Scale beyond one institute by adding an explicit tenant model and testing tenant isolation. This release is designed for one institute, not a multi-tenant SaaS service.
- Add pagination/export/search for larger institutes. The staff account view currently lists the latest 500 accounts, recent reports/enquiries 200/100 and the audit view the latest 100 events. Older data stays in the database; large-scale reporting is not complete.
- Confirm policy wording, institutional consent records and permissions for collecting school learner data with the responsible institute owner. The software is not a legal compliance certification.

## Verification performed

The build and automated verification record is in `gcp/VERIFICATION.md`. The current Sites version retains its existing shared audience. No GCP account, DNS record, billing setting, resource or production environment has been changed. No browser QA or Cloud SQL connection test can be claimed until those are actually run.

## Primary references

- Google Cloud: [Connect Cloud Run to Cloud SQL](https://docs.cloud.google.com/sql/docs/postgres/connect-run)
- Google Cloud: [Cloud Run container contract and filesystem](https://docs.cloud.google.com/run/docs/container-contract)
- Google Cloud: [Secret Manager integration](https://docs.cloud.google.com/run/docs/configuring/services/secrets)
- Google Cloud: [Create Cloud Run jobs](https://docs.cloud.google.com/run/docs/create-jobs)
- Google Cloud: [Cloud SQL instance creation options](https://docs.cloud.google.com/sdk/gcloud/reference/sql/instances/create)
- Google Cloud: [Point-in-time recovery](https://docs.cloud.google.com/sql/docs/postgres/backup-recovery/pitr)
- Google Cloud: [IAP for Cloud Run](https://docs.cloud.google.com/run/docs/securing/identity-aware-proxy-cloud-run)
- Next.js: [Self-hosting](https://nextjs.org/docs/app/guides/self-hosting)
- node-postgres: [Pooling](https://node-postgres.com/features/pooling) and [transactions](https://node-postgres.com/features/transactions)
- OWASP: [Authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) and [password storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- O*NET: [Interest Profiler](https://www.onetcenter.org/IP.html) and [technical manual](https://www.onetcenter.org/reports/IP_Manual.html)
- Moodle: [Roles and context](https://docs.moodle.org/501/en/Roles) and [quiz review settings](https://docs.moodle.org/501/en/Quiz_admin_settings)

## Moodle integration

Moodle is not part of this Node deployment package and is not integrated today. Reserve `learn.techadivas.com` for a separate Moodle PHP service. Follow `docs/MOODLE-INTEGRATION.md` for the role mapping, server-to-server enrolment synchronization, receipt-only review/gradebook/API policy, GCP hosting and staged course cutover. Keep prices and counselling in private ADIVAS administration. Do not run both assessment engines actively for the same migrated course.

The version 8 responsive correction record is in `docs/RESPONSIVE-REVIEW.md`. It includes the reported screenshot defects, implemented fixes, static/rendering checks and outstanding browser/device acceptance. Automated assertion counts are not a production-readiness certificate.
