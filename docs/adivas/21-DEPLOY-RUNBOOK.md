# Deploying school.techadivas.com (and www.techadivas.com): manual runbook

Use this for every release. Both sites run from ONE image: the Cloud Run services `adivas-education` (school) and `adivas-engineering` (corporate) use the same container, and the seven Cloud Run jobs (`adivas-school-migrate`, `adivas-corp-migrate`, `adivas-school-smoke`, `adivas-corp-smoke`, `adivas-school-bootstrap`, `adivas-school-cleanup`, `adivas-school-notify`) are pinned to that image's digest.

Project `tech-adivas`, region `asia-south2`, database `adivas-pg` (Cloud SQL), images in Artifact Registry `adivas-images`.

## 0. Before you start (once per terminal)

```bash
export PATH=/opt/homebrew/share/google-cloud-sdk/bin:$PATH && cd ~/dev/adivas-lms && gcloud config set project tech-adivas
```

Choose a release tag (date plus a running number) and keep it in a variable. Use a NEW tag every release; never reuse one.

```bash
RELEASE=release-YYYYMMDD-N
```

```bash
REPO=asia-south2-docker.pkg.dev/tech-adivas/adivas-images/adivas-education
```

Rules: nothing here is committed to git automatically; if the release has a new migration file in `gcp/migrations/`, it must be new (numbered after the last one) and additive. Migrations are hash-locked, so never edit one that has already been applied.

## 1. Check the code (the release gate)

```bash
bash scripts/ci.sh
```

This is the same gate CI runs: locked install, typecheck, content validation, unit tests, the end-to-end suite, the production build and a dependency audit (see `22-CI-AND-OBSERVABILITY.md`). It must end with "All gates passed". Read the audit lines even though they do not fail the gate.

## 2. Back up the database

```bash
gcloud sql backups create --instance adivas-pg --description "before $RELEASE"
```

## 3. Build and push the image (about 3 minutes)

```bash
gcloud builds submit . --region asia-south2 --tag $REPO:$RELEASE
```

Copy the `sha256:...` digest printed on the line `release-...: digest: sha256:...`, then:

```bash
IMG=$REPO@sha256:PASTE_DIGEST_HERE
```

## 4. Point every job at the new image

```bash
for j in adivas-school-migrate adivas-corp-migrate adivas-school-smoke adivas-corp-smoke adivas-school-bootstrap adivas-school-cleanup adivas-school-notify; do gcloud run jobs update $j --region asia-south2 --image $IMG; done
```

## 5. Run the database migrations (a no-op when there is no new file)

```bash
gcloud run jobs execute adivas-school-migrate --region asia-south2 --wait
```

```bash
gcloud run jobs execute adivas-corp-migrate --region asia-south2 --wait
```

Both must end with "successfully completed". If one fails, stop: do not deploy; the old code still works with the old database (migrations are additive).

## 6. Deploy canary revisions (they receive NO live traffic)

```bash
gcloud run deploy adivas-education --region asia-south2 --image $IMG --no-traffic --tag canary
```

```bash
gcloud run deploy adivas-engineering --region asia-south2 --image $IMG --no-traffic --tag canary
```

Note the two new revision names printed ("revision [adivas-education-000NN-xxx] ... serving 0 percent"). Canary URLs are not reachable from outside (ingress is restricted), so the smoke jobs below test the new image.

## 7. Run the smoke jobs and read the results

```bash
gcloud run jobs execute adivas-school-smoke --region asia-south2 --wait
```

```bash
gcloud run jobs execute adivas-corp-smoke --region asia-south2 --wait
```

```bash
for j in adivas-school-smoke adivas-corp-smoke; do echo "== $j"; gcloud logging read "resource.type=\"cloud_run_job\" AND resource.labels.job_name=\"$j\" AND textPayload:\"SMOKE\"" --limit 50 --format="value(timestamp,textPayload)" --freshness=15m | sort | cut -c28-180; done
```

Good results (the school smoke script also asserts that retired written-assignment actions answer 404: keep them that way): pages 200; `anon ... 403`; `fee-leak none`; `gcs put/get/delete 200/200/204`; the corporate job ends with `enquiry row removed ok`. The smoke script itself is stored in the job's `SMOKE` environment variable (base64); to add a check, decode it, edit, re-encode and run `gcloud run jobs update adivas-school-smoke --region asia-south2 --update-env-vars "SMOKE=<base64>"`.

## 8. Move live traffic (only after Step 7 looks right)

```bash
gcloud run services update-traffic adivas-education --region asia-south2 --to-tags canary=100
```

```bash
gcloud run services update-traffic adivas-engineering --region asia-south2 --to-tags canary=100
```

## 9. Verify the live sites

```bash
for u in https://school.techadivas.com/school https://school.techadivas.com/school/challenge https://school.techadivas.com/learn https://www.techadivas.com/; do printf "%s " $u; curl -s -o /dev/null -w "%{http_code}\n" $u; done
```

Also check `https://school.techadivas.com/api/health?jobs=1` returns 200 (the notification job is running). Then open the release's new pages in a browser, sign in as a test learner and a staff user, and try the main changes by hand. Check traffic:

```bash
gcloud run services describe adivas-education --region asia-south2 --format="value(status.traffic)"
```

## 10. Roll back (if anything is wrong)

List recent revisions, pick the previous good one (the one that had traffic before Step 8):

```bash
gcloud run revisions list --service adivas-education --region asia-south2 --limit 5
```

```bash
gcloud run services update-traffic adivas-education --region asia-south2 --to-revisions PREVIOUS_REVISION=100
```

Do the same for `adivas-engineering`. Rolling back code does not undo migrations (they are additive and safe for old code). To restore data, use the Cloud SQL backup from Step 2 (console: SQL > adivas-pg > Backups), which is a separate, deliberate decision.

## 11. Record the release

Write the new revision names and image tag in `docs/adivas/02-CHANGES.md` and keep the previous revision names as the rollback target.

## Configuration notes

- Environment variables and secrets live on the services and jobs, not in the image. To change one: `gcloud run services update adivas-education --region asia-south2 --update-env-vars NAME=value` (and the same for `adivas-engineering` if it applies), which creates a new revision; test it like any release.
- Result emails: `MAIL_PROVIDER=gmail`; the Skill Challenge result is sent as `RESULT_MAIL_SENDER` (default `admin@techadivas.com`), falling back to `GMAIL_SENDER`.
- Per-IP rate limits (login, password reset, enquiries, leads, verification) need `TRUSTED_PROXY_HOPS=2` on both services: behind the Google load balancer the client address is the 2nd entry from the end of X-Forwarded-For. Without it every visitor shares one bucket (lib/network.ts).
- Two-step sign-in is off in production (`MFA_REQUIRED` unset) by decision; do not turn it on unasked.
- If Claude Code's permission check blocks a `gcloud` command, run it yourself in a terminal; the commands above are the same ones it runs.
