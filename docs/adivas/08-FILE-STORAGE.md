# File uploads and storage (implemented and tested locally, 12 October 2026)

Code: `lib/storage.ts` (providers), `lib/uploads.ts` (validation and authorisation), `lib/scan.ts` (optional ClamAV), `app/api/files/route.ts`, `gcp/migrations/007_files.sql`. Screens: the assignment form (`/learn/assignments`) and the trainer review page (`/trainer/assignments`).

## Design decisions
- **Server-mediated, private storage.** Browsers upload to the app, never to the bucket, and downloads go through an authorised route. No public URLs, no signed URLs to leak. At 10 MB per file this is simpler and safer than signed upload URLs; revisit for video (see below).
- **Provider abstraction, kept small:** `gcs` (Google Cloud Storage JSON API, authenticated with the Cloud Run service account through the metadata server, so no keys live in the image), `local` (a directory; development and tests; refused in production unless `STORAGE_ALLOW_LOCAL=1`, because Cloud Run disks are not durable), `memory` (unit tests). No Cloudflare R2, S3, Supabase or iCloud code was written: GCS is already the platform, and iCloud/CloudKit is not suitable as shared object storage for browser users on Cloud Run (it is tied to Apple IDs and Apple's SDKs; no server-side service-account model).
- **Uploads are optional.** With no storage configured, `/api/files?op=limits` reports `enabled:false`, the file picker is hidden and text submissions work as before.
- **The database is the access list.** Objects have random keys (`submissions/<assignment>/<learner>/<file id>`); the `files` table maps ids to owners and submissions. Original names are stored only in the database, sanitised.

## Security controls (each covered by an automated test)
Type allowlist by extension **and** content signature (pdf, png, jpg/jpeg, docx, xlsx, pptx, zip, and plain-text code/data files); SVG, HTML-as-document, scripts and executables are refused; disguised files (a program named `.pdf`, a PNG named `.jpg`) are refused. Office files are opened to refuse macros and wrong families; zip files are inspected (central directory only) to refuse path traversal, absolute paths, programs and scripts, bombs (ratio and total size), more than 1000 entries, damaged or empty archives. Limits: 10 MB per file, 5 files and 25 MB per submission, 200 MB per learner. Filenames sanitised (Tamil and other Indic scripts preserved). Downloads: owner, the reviewing trainer for that course, and administrators with review rights only; everyone else gets "not found"; staff downloads are audited; responses are attachments (images inline) with `nosniff`, `Cache-Control: private, no-store` and a `sandbox` Content-Security-Policy that overrides the site policy for this route. A failed database write deletes already-stored objects. Same-origin check, sign-in, and a per-user hourly upload limit apply.

## Virus scanning
Not built into the app image. If you run ClamAV (for example a `clamd` sidecar or a small Cloud Run service) set `CLAMAV_HOST` (and `CLAMAV_PORT`, default 3310). Files are then streamed to it (INSTREAM protocol) and infected files are refused. `UPLOAD_SCAN=required` makes uploads fail when the scanner is missing or down; without it, files are stored marked `unscanned`. **Tested against a fake scanner that speaks the protocol, not a real ClamAV.**

## Google Cloud setup (to be run by the person with project access; nothing has been created)
```bash
export PROJECT=YOUR_PROJECT REGION=asia-south1 BUCKET=adivas-learner-files-YOURSUFFIX EDU_SA=adivas-education@$PROJECT.iam.gserviceaccount.com
gcloud storage buckets create gs://$BUCKET --project=$PROJECT --location=$REGION \
  --uniform-bucket-level-access --public-access-prevention
gcloud storage buckets add-iam-policy-binding gs://$BUCKET \
  --member="serviceAccount:$EDU_SA" --role=roles/storage.objectUser      # this bucket only; not project-wide
# Cloud Run (education service): GCS_BUCKET=$BUCKET STORAGE_PROVIDER=gcs
```
Recommended: keep the default 7-day soft delete; do not enable Object Versioning unless you accept the extra storage; add a lifecycle rule that matches your retention policy (decide the period with advice on the DPDP Act and the institute's policy); alert on storage growth. The service account needs no other storage role. Set a billing budget before enabling.

## Environment
| Name | Purpose |
|---|---|
| `STORAGE_PROVIDER` | `gcs` in production |
| `GCS_BUCKET` | Bucket name |
| `CLAMAV_HOST`, `CLAMAV_PORT`, `UPLOAD_SCAN` | Optional scanning (see above) |
| `STORAGE_LOCAL_DIR`, `STORAGE_ALLOW_LOCAL=1` | Local provider (development/tests only) |
| `STORAGE_EMULATOR_HOST`, `GCS_ACCESS_TOKEN` | Test hooks for the GCS client |

## Verified and not verified
**Verified:** 12 upload unit tests (types, disguised files, macros, zip tricks, limits, filenames, scanner protocol, local/memory storage, the GCS client's request shapes against a fake JSON API, authorisation matrix, cleanup after failures, quota); 24 new HTTP checks including the real multipart route, cross-user access, Tamil filenames, download headers; the browser upload form and trainer download links; the production container with and without storage. **Not verified:** a real GCS bucket (the client was checked against a fake that follows the JSON API; token retrieval from the metadata server was not exercised), a real ClamAV, IAM, throughput at scale.

## Not built
Large files and video (needs signed resumable uploads and a transcoding/streaming decision), profile photos, course documents and a content-studio file library, direct-to-bucket uploads, malware scanning inside the app image, automatic retention/deletion jobs (delete is by operator action; there is no learner-facing delete), orphan-object cleanup (objects without rows can only appear after a crash between storing and writing, and are not swept), per-file previews (PDF viewer), image resizing, and encrypting objects with customer-managed keys.
