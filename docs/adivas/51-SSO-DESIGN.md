# Single sign-on for corporate cohorts: design (2026-10-24)

Status: **design only. No code written, nothing deployed.** Needs owner decisions (section 12) before any build or any production change.
Context: owner decision 2026-10-24 puts SSO (OIDC and SAML) in the first media-portal release for corporate cohorts (see 47-MEDIA-PORTAL-BRIEF.md, requirement 7).

## 1. What exists today (read from the code)

| Area | Today | Where |
|---|---|---|
| Sign-in | Email + password only; PBKDF2 hash in `students`; `limited()` rate limits per IP and per email | `app/api/portal/route.ts` (action `login`) |
| Session | Random token in cookie `adivas_session` (HttpOnly, Secure, SameSite=Strict); only its hash is stored in `sessions` (`hash, student_id, expires, mfa_ok, last_seen, active_role`). Learner 7 days, staff 8 h and 1 h idle. Max 5 live sessions per account | `lib/security.ts`, migrations 001, 005, 025 |
| MFA | TOTP; mandatory for super_admin and finance_admin, optional switch for other staff. A session starts with `mfa_ok=0` until the code is verified | `lib/mfa.ts`, `app/api/auth/route.ts` |
| Roles | `students.role` (one main role) + `user_roles` for extra staff roles. Learner/parent/recruiter have no permissions; staff use `roleMatrix` in `lib/rbac.ts`, deny by default | `lib/rbac.ts` |
| Accounts | Created only by invitation (72 h single-use link, user sets own password) or admin action; `mayCreateRole` limits who can create which role | `lib/invite.ts` |
| Cohorts | `batches` (course, mode, trainer) and `batch_members`; `students.audience` is a free tag. **There is no organisation table.** The only external-company concept is `employers` / `employer_users` (recruiters, migration 027) | migrations 002, 027 |
| Audit | `audit` table, hash-chained and edit-proof (migration 041); `audit(db, actor, action, resource, detail)` | `lib/rbac.ts`, `lib/audit-chain.ts` |
| Public paths | `proxy.ts` only does redirects and surface separation; no auth in it. Cloud Run, single region, one image with several surfaces | `proxy.ts` |

Consequence: SSO is additive. The app's own session stays the single thing every API trusts; SSO only replaces **how the session is created**.

## 2. Recommended approach

**Use Google Cloud Identity Platform (the paid tier of Firebase Auth) purely as a SAML/OIDC broker. Keep our own `adivas_session` cookie.**

How it fits: the browser goes to the customer's IdP via Identity Platform, comes back with a verified ID token, our server verifies that token (Google public keys), finds or creates the `students` row, then issues the normal session exactly as `login` does. No API, role check or proxy changes. Identity Platform never becomes the session authority, so rollback is "turn off SSO for that org".

Why not the others:

| Option | Cost (verify at purchase) | Effort | Verdict |
|---|---|---|---|
| **Identity Platform as broker (recommended)** | Pay per monthly active user for SAML/OIDC users after a free allowance; for a single institute with a few corporate cohorts this should be small. No per-connection fee | Medium | Already on GCP (same project, IAM, billing, Madurai/asia region concerns are the same). Handles SAML signature, certificate, assertion handling and OIDC discovery for us. Quotas on the number of providers per project must be checked before promising "unlimited orgs" |
| Library inside the app (openid-client for OIDC, node-saml/samlify for SAML) | Free | High, and ongoing | Gives full control and zero vendor, but we own SAML security (XML signature wrapping, replay, cert rotation). OIDC alone is easy; SAML is where bugs live. Acceptable **only** if every customer uses OIDC |
| Managed enterprise broker (WorkOS, Auth0, etc.) | Typically a per-connection monthly fee per customer organisation | Lowest | Best customer-IT onboarding (admin self-service portal). Fee per customer is likely above this institute's margin at small cohort sizes. Revisit if corporate volume grows |
| Keycloak self-hosted | Compute + DB + upgrades | High | Another system to patch and back up. No |

Fallback if Identity Platform quotas or Madurai-region/data-residency questions block it: library route for OIDC first (Entra ID, Okta and Google Workspace all support OIDC), SAML only when a customer insists.

## 3. Data model (additive migration 063+, nothing existing altered except new nullable columns)

```
organisations(id, name, slug, status['active','suspended'], sso_mode['off','optional','required'],
              default_batch_id NULL, default_role 'learner', jit_enabled, created, created_by)
org_domains(domain PRIMARY KEY, org_id, verified_at, verified_by)       -- one domain, one org
org_idp(org_id, protocol['oidc','saml'], provider_id,                    -- Identity Platform provider id, e.g. oidc.acme / saml.acme
        display_name, enabled, attr_map jsonb, group_map jsonb, created, updated)
org_members(user_id, org_id, external_id, source['sso','invite'], first_sso_at, last_sso_at)
ALTER TABLE students ADD COLUMN org_id text NULL;                       -- nullable: all existing rows unaffected
ALTER TABLE sessions ADD COLUMN auth_method text NOT NULL DEFAULT 'password',   -- 'password' | 'sso'
                    ADD COLUMN sso_session_ref text NULL;
```

No secrets in our database: OIDC client secrets and SAML certificates live in Identity Platform config (or Secret Manager if we go the library route). Migration ships with the usual gate, backup, canary and smoke; additive only.

## 4. Per-organisation IdP configuration

1. Super admin creates the organisation (name, slug) in a new admin page (permission `organisations.manage`, super_admin only, audited).
2. Customer IT supplies **OIDC**: issuer URL, client ID, client secret; or **SAML**: IdP entity ID, SSO URL, signing certificate. We give them: redirect/ACS URL, SP entity ID, expected claims (`email`, `name`, optional `groups`).
3. Super admin adds the provider; a **Test sign-in** button must succeed (as the admin) before `enabled` can be set.
4. Customer proves the email domain: a DNS TXT record (`adivas-verify=<token>`) or an email-to-admin-address check. Only a verified domain can route. This prevents one org claiming another's domain.
5. Attribute map: which claim is email, name, and optionally which group maps to which batch.

Onboarding is manual at first (a runbook, about 1 h per customer). Self-service admin for customer IT is out of scope until volume justifies it.

## 5. Domain-based routing

- Login page keeps email + password. New first step: user types email, a rate-limited `POST /api/sso/discover` looks up the domain in `org_domains`. If the org has SSO enabled, the page shows "Continue with <Company>"; otherwise the password field.
- Response must not reveal whether an account exists; it reveals only that a domain uses SSO (which is public by nature). Same response time for unknown domains.
- Direct link per org for onboarding mails: `/learn/sso/<slug>`.
- Public email domains (gmail.com, outlook.com, etc.) are rejected as an org domain.

## 6. Just-in-time provisioning and mapping

On a successful SSO callback (server verifies ID token signature, issuer, audience, expiry, nonce, and that `email_verified` or an IdP-asserted email is present):

1. Match order: `org_members.external_id` (stable IdP subject) first, then verified email inside an org domain. **Never match on email alone across orgs.** Email must be in one of that org's verified domains.
2. Existing account, same email, `org_id` empty (e.g. a learner already invited): link it, record `org_members`, audit `sso-link`. Staff roles and parent/recruiter accounts are **never auto-linked**; they stay on password + MFA (see risks).
3. No account and `jit_enabled`: create `students` row with `role='learner'` only, `audience='corporate'`, `org_id`, random unusable password hash (same pattern as invites), `must_change=0`, consent flag unset so the existing consent step still shows.
4. Batch: add to `org.default_batch_id` via `batch_members` if set and capacity allows; otherwise create with no batch and flag in the org report as "unassigned". Group-to-batch mapping (`group_map`) optional in phase 2.
5. Role: SSO can only ever produce `learner`. Any elevation (trainer, admin) stays a manual action by a super admin, as today. IdP-supplied roles or groups are ignored for permissions.
6. Deprovisioning: IdP removal does not reach us in phase 1 (no SCIM). Mitigations: short SSO re-auth window (section 8), org-level "suspend org" switch, admin deactivate (`students.active=0` already blocks sessions). SCIM is a later, only-if-asked item.

## 7. Enforcing SSO-only for an organisation

`sso_mode`: `off`, `optional`, `required`.
- `required`: password login for any account with that `org_id` returns the standard "incorrect" error path routed to SSO (no password hash check shortcut that leaks existence); password reset requests for those accounts are no-ops with the generic message; invitations for that org are SSO-link invitations.
- Break-glass: one named org contact may keep a password if the owner approves, otherwise none. Staff (our own) are never org members.
- Enforced in server code at login, reset and invite, not in the UI.

## 8. Session handling and logout

- After callback we create the same `sessions` row and cookie; `auth_method='sso'`. `mfa_ok=1` for learners because the customer IdP is the authenticator (we trust its MFA policy for corporate learners; staff never use this path).
- Lifetime: learner sessions are 7 days today. For `sso_mode='required'` orgs recommend **24 h hard cap** with silent re-redirect, so IdP-side offboarding takes effect within a day. Configurable per org, default 24 h. Needs owner approval (question 5).
- Logout: our `logout` already deletes the session row. Phase 1 = local logout plus a "sign out of your company account too" link. Single logout (IdP-initiated back-channel) is phase 3 and optional because it is poorly supported across IdPs.
- Cookie stays SameSite=Strict, but SSO callbacks are cross-site top-level navigations: the callback route sets the session cookie in its own response (works with Strict as the cookie is set, not sent, on that response). Verify in test.
- Existing cap of 5 live sessions and `last_seen` logic unchanged.

## 9. Audit

Use `audit()`; add actions: `sso-login`, `sso-login-denied` (with reason: domain-unverified, org-suspended, no-jit, email-mismatch), `sso-link`, `sso-jit-create`, `org-create`, `org-idp-change`, `org-domain-verify`, `org-sso-mode-change`, `org-suspend`. Never store tokens or full assertions; store provider id, org id and a hash of the IdP subject. Failed callbacks are rate limited with `limited('sso:'+ip)`.

## 10. Per-organisation reporting hooks

`students.org_id` + `org_members` is the single join key. Each report below is a read-only query, org-scoped, behind a new permission `organisations.read` (super_admin, academic_head) and, later, a customer "org admin" role limited to their own org (phase 3, needs a new role and owner approval):
- roster and enrolment status, batch assignment and unassigned learners
- progress and attendance by batch and module (feeds from module videos and live-session attendance)
- quiz and assessment outcomes, certificate issue
- sign-in activity (first/last SSO login, never-signed-in)
- CSV export through the existing exports route, audited, personal data minimised; consent and data-request rules in migration 022 apply.

## 11. Security risks and controls

| Risk | Control |
|---|---|
| Account takeover by claiming an email in a different IdP | Domain must be verified per org; match only inside that org's domains; no cross-org email matching; stable subject stored after first login |
| Privilege escalation via IdP groups | SSO yields `learner` only; staff roles never linked |
| Linking a staff or parent account to a customer IdP | Blocked; staff stay password + MFA |
| SAML signature wrapping, replay, unsigned assertions | Broker handles it (reason for choosing Identity Platform); we additionally check issuer, audience, nonce, expiry, and one-time `state` |
| Open redirect / login CSRF | Fixed callback URL, `state` bound to a short-lived cookie, return path allow-list |
| Org discovery abuse (enumeration) | Rate limit, uniform responses, domains only |
| Stale access after employee leaves | 24 h SSO session cap, org suspend, deactivate; SCIM later |
| Customer IdP outage locks out learners | Status page note; optional break-glass per org (owner decision) |
| Data residency / region | Identity Platform stores identities in Google's auth service (not our asia-south2 database); confirm acceptable and put in the customer data-processing text. Our DB keeps only the matching fields |
| Secrets exposure | Client secrets only in Identity Platform / Secret Manager, never in tables or logs |
| Learner can no longer use password after org turns `required` | Communicate via org onboarding mail; admin can switch org to `optional` |

## 12. Test plan

- Unit: callback validation (bad signature, wrong audience/issuer, expired, replayed nonce, missing email), domain matching (subdomain, case, lookalike `acme.com.evil.com`), JIT rules, never-link-staff, `required` mode blocks password login and reset.
- Integration against real test IdPs: a free Entra ID tenant, an Okta developer org, a Google Workspace trial or Google as OIDC; one SAML and one OIDC flow each; IdP-initiated vs SP-initiated.
- Security: attempt cross-org email takeover, staff-email-in-org-domain, forged `state`, open-redirect parameter, expired session reuse, session fixation, rate-limit behaviour; run the existing 12-SECURITY-AND-SESSION-REVIEW checks again.
- Browser: Safari/Chrome SameSite behaviour on callback, mobile in-app browsers, third-party-cookie blocking.
- Regression: password learners, staff MFA, role switch, parent and recruiter sign-in unchanged; five-session cap; logout.
- Release: normal gate, DB backup, canary, smoke, owner approval; SSO ships dark (all orgs `off`) and is enabled per org.

## 13. Phased build plan (effort for one developer, in working days, estimates not commitments)

| Phase | Scope | Effort |
|---|---|---|
| 0 | Owner decisions, enable Identity Platform in a **non-production** setup, confirm quotas, pricing and residency | 1 |
| 1 | Migration (orgs, domains, idp, members, session columns); OIDC and SAML via broker; discovery step on login page; JIT learner + default batch; `optional` and `required`; audit events; admin page to create orgs and test a connection | 8 to 10 |
| 2 | Reporting hooks and org roster/progress CSV; group-to-batch mapping; per-org session cap; domain verification by DNS; runbook for onboarding a customer | 4 to 5 |
| 3 (only if asked) | Customer org-admin role, IdP-initiated login, single logout, SCIM-style deprovisioning, self-service config | 8 to 12 |
| Test and hardening throughout | Test IdP tenants, security tests, release | included, plus 2 to 3 days for the pilot customer onboarding |

Cloud cost: expected small (per-MAU only beyond the free allowance, plus negligible Cloud Run change). Exact figure must be confirmed on Google's current Identity Platform price list when the owner approves; this document does not quote one.

Dependency: the live-session and module-video work does not block SSO; SSO only needs `batch_members`, which exists.

## 14. Questions the owner must answer

1. How many corporate customers and learners are expected in the first 6 months, and does the first customer already name their IdP (Entra ID, Okta, Google, other)? This decides OIDC-only versus SAML.
2. Is a per-customer onboarding fee or SSO surcharge planned, given the manual setup of about an hour each?
3. Approve Identity Platform (Google) as the broker, and confirm identities held in Google's auth service are acceptable for customer data-protection terms?
4. Should SSO ever grant anything beyond `learner` (e.g. a customer training lead who views their cohort's progress)? Recommended: no in phase 1, add a scoped org-admin role in phase 3.
5. Session length for SSO-required orgs: 24 hours recommended, or keep the learner 7 days?
6. May a customer keep a break-glass password for one admin contact, or is SSO strictly the only way in?
7. Should existing invited learners of a company be auto-linked to SSO on first login (recommended, same email, same verified domain), or invited again?
8. Is automatic removal when an employee leaves (SCIM) a customer requirement now, or is the 24 h session cap enough?
9. Which batch should JIT users join: one default per organisation, or mapped from IdP groups?
10. Approve a non-production Identity Platform setup for Phase 0 (no production change until you approve the release).
