# Credential proposal: certificate verification audit and project evidence record (2026-10-23)

Status: PROPOSAL ONLY. No schema, API, issuing or verification code was changed for this document. The public pages (/school/certificates, /school/placements) describe only what exists today and label the project record as "Planned capability, not yet issued".

## 1. Current state of certificate verification (read from the code)

| Area | Today | Where |
|---|---|---|
| Table | `certificates(id, student_id, course_id, verify_code, issued_by, issued_at, override_reason, revoked_at)`; one certificate per learner and course (unique index) | gcp/migrations/002, 006 |
| Identifier | `ADV-` plus 12 random characters from a 31-symbol alphabet (no look-alikes), from `crypto.randomBytes`, grouped as `ADV-XXXX-XXXX-XXXX`; about 59 bits | `newVerifyCode`, lib/learning.ts |
| Issuing | Needs permission `certificates.issue`; eligibility checks (weeks, quizzes, attendance, mandatory components); an override needs a written reason of 10+ characters, and mandatory/score gates can never be overridden; action written to the audit log; learner notified | `issueCertificate` |
| QR | The PDF embeds a QR of `<base>/verify/<code>` (error correction M), with "Scan to verify" | lib/certificate-pdf.ts |
| Public check | Page `/verify/<code>` (server-rendered, `noindex`) and JSON `GET /api/certs?code=`. Input must match `^ADV-[A-Z0-9-]{8,16}$`; unknown and malformed codes give the same "not found" answer | app/verify, `verifyCertificate` |
| Disclosure | Name, course, issue date, issuer, and a note that it is an institute certificate. School-age learners appear as first name plus last initial. No email, phone, ID, score, batch or trainer | `verifyCertificate` |
| Revocation | `revokeCertificate` (same permission) sets `revoked_at`, needs a reason (10+ characters), writes `certificate-revoke` to the audit log; the public page says "withdrawn" and shows no reason; a revoked certificate has no PDF, vanishes from the dashboard and resume, and drops a Skill Passport skill from "Proven" | learning.ts, passport.ts |
| PDF access | Only the owner or certificate staff; revoked certificates have none | `/api/certs?op=pdf` |
| Audit trail | Issue, override and revoke are recorded in the hash-chained audit log (`verifyAuditChain`) | lib/audit-chain.ts |
| Rate limiting | API route: 60 checks per hour per address (600 behind the gateway) | app/api/certs/route.ts |

## 2. Security and privacy review

Strengths: high-entropy unguessable codes; identical not-found answers (no oracle between malformed and unknown); minimal disclosure and child protection; revocation is immediate because every check reads the live row; issuing and revoking are permissioned and audited; verification page is not indexed.

Findings, in priority order:

1. **The `/verify/<code>` page is not rate limited.** Only the JSON route is. The page runs the same database lookup, so an attacker can enumerate or hammer it unthrottled. Mitigation: apply the same `limited('verify:'+ip, ...)` check in the page, or route the page through one shared function. (Enumeration is impractical at 59 bits, so this is mainly an availability and abuse issue.)
2. **Full legal name is public to anyone holding the code** for adult learners. This is normal for certificates, but it is disclosed with no consent record. Mitigation: show the privacy statement at enrolment, and offer a learner setting "show initials only" (field `name_display`).
3. **Revoked check discloses nothing but also gives no date.** Employers cannot tell when it was withdrawn. Optional: show the revocation month (not the reason).
4. **No verification log.** Nobody can see how often a certificate is checked, or detect scraping. Mitigation: counters only (certificate id, day, hits), no addresses, consistent with `site_events`.
5. **Code is the only credential for lookup.** The QR encodes the code in a URL, so it appears in browser history and server logs. Acceptable (it is public by design), but codes must not be treated as secrets and the page already uses `noindex`.
6. **Modulo bias** in `newVerifyCode` (256 mod 31): negligible for this use; fix by rejection sampling if the code is ever lengthened.
7. **Verification does not bind to the document.** Anyone can print a real code on a forged certificate; the page shows the real learner's name, so a verifier must compare the name and course to the paper. The public explanation should say this (the new page does: it states what is checked).
8. **No signed artefact.** A forged PDF carrying a real QR cannot be detected from the file alone. Optional: add a PDF signature (see 4).

## 3. Gap analysis

| Needed for the brief | Exists | Missing |
|---|---|---|
| Unique certificate ID + QR verification | Yes | page rate limit, verification counters |
| Course name and completion date on the check | Course and issue date | explicit completion date (issue date is used); training period only on the PDF |
| Authenticity against institute records | Yes (live database read) | none |
| Revocation | Yes, with audit | revocation date shown, reason category |
| Audit trail | Issue, override, revoke | verification activity (counts) |
| Privacy controls | School-age masking | learner choice of name display, consent record |
| Skill Passport | Per-outcome levels, private share link (max 3 active, 90 days default, 365 maximum, revocable, name optional) | link to project evidence |
| Project completion record | Nothing | whole capability (below) |
| Company-branded reviewer approval | Nothing | reviewer role, approval workflow |

## 4. Proposed: Tech Adivas Project Completion Record

A record that a learner completed a defined project, reviewed by an authorised Tech Adivas reviewer. It is separate from the course certificate and never implies employment, endorsement by a client, or an external qualification. It must not be shown as live until reviewers exist and the first record is issued.

### 4.1 Fields

`objective`, `learner_contribution`, `technologies[]`, `deliverables[]`, `evaluation_criteria[]` (with the result against each), `reviewer_id` and `approved_at`, `evidence_links[]` (URL, label, kind; learner-owned or institute-hosted), `completed_on` (month and year), `status` (`draft`, `submitted`, `approved`, `issued`, `revoked`), `verify_code`, `visibility` (`private`, `link`), and the link to the learner, course and optional passport outcome ids.

### 4.2 Tables (proposal, not applied)

```sql
CREATE TABLE project_records (
  id text PRIMARY KEY, student_id text NOT NULL REFERENCES students(id), course_id text NOT NULL REFERENCES courses(id),
  title text NOT NULL, objective text NOT NULL, contribution text NOT NULL, technologies jsonb NOT NULL DEFAULT '[]',
  deliverables jsonb NOT NULL DEFAULT '[]', criteria jsonb NOT NULL DEFAULT '[]', completed_on text NOT NULL,   -- 'YYYY-MM'
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','submitted','approved','issued','revoked')),
  verify_code text UNIQUE, reviewer_id text REFERENCES students(id), approved_at bigint, issued_at bigint,
  revoked_at bigint, revoke_reason text NOT NULL DEFAULT '', visibility text NOT NULL DEFAULT 'private', created bigint NOT NULL, updated bigint NOT NULL);
CREATE TABLE project_evidence (id text PRIMARY KEY, record_id text NOT NULL REFERENCES project_records(id), kind text NOT NULL, label text NOT NULL, url text NOT NULL, added bigint NOT NULL);
CREATE TABLE verification_counts (day text NOT NULL, kind text NOT NULL, ref text NOT NULL, hits int NOT NULL DEFAULT 0, PRIMARY KEY (day, kind, ref));
ALTER TABLE certificates ADD COLUMN name_display text NOT NULL DEFAULT 'full' CHECK (name_display IN ('full','initials'));
```

### 4.3 Roles and workflow

New permission `project_records.approve`, held only by named, authorised Tech Adivas reviewers (a separate role from trainers and from `certificates.issue`). The learner drafts and submits; the trainer comments; only a reviewer can set `approved`; issuing sets the code and writes `project-record-issue` to the audit chain; the approver cannot be the learner and cannot be the person who drafted evidence. Revocation needs a reason and is audited like certificates.

### 4.4 API (proposal)

`POST /api/project-records` actions `draft`, `submit`, `approve`, `issue`, `revoke`, `share`; `GET /api/project-records?code=` for the public check, rate limited like certificates and with the same minimal disclosure plus title, technologies and month. Public page `/verify/p/<code>`, `noindex`. Evidence links are shown as plain links with `rel="noopener noreferrer"`; they are never fetched by the server (no SSRF).

### 4.5 Privacy and abuse controls

Default `private`; the learner turns on a share link they can revoke (same model as passport shares). School-age learners: initials only, and no public record without a guardian consent flag. No employer name may be stored unless a signed agreement is on file (as in the placement hub). Per-address rate limit and counters on the public check. Evidence text is length-limited and escaped.

### 4.6 Rollout

1. Ship the page rate limit and verification counters (small, safe, no new feature).
2. Add `name_display` choice.
3. Define the reviewer role, then build the draft-to-issue workflow behind a flag, with the audit entries.
4. Only then change the public copy from "planned" to "available", for records that exist.

## 5. What the website says today

The Certificates page says the project record is planned and not yet issued, labels every preview card "Sample record", uses no invented learner, project or employer, and states that verification confirms authenticity against institute records, not industry recognition.
