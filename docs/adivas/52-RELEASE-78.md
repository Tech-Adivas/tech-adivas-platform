# 52. Release 78 (module videos dark, live sessions, courses page polish, TCPS theme)

Status (2026-10-24): **LIVE at 100% (owner approved). Rollback: education 00206-yep, engineering 00128-tow, tcps 00014-xoy.** Migrations 062 and 063 applied to both databases. 7 jobs pinned to the digest below. School smoke (execution adivas-school-smoke-974lj) and corp smoke (adivas-corp-smoke-q77rq) passed on the same digest. No IAP annotation on any service.

Canaries (0%): adivas-education 00208-cam, adivas-engineering 00130-buk, adivas-tcps 00016-yey (tag `canary`; ingress is load-balancer only, so smoke jobs are the check).

- Image `release-20261024-78`, digest `sha256:23e8b0d9ee9bd71a4e6cbb1e2f9e01b19e3ccf2a8d5552d91135588ee071605f`. Backup "before release 78" (Cloud SQL `adivas-pg`).
- Gate: `tsc` clean, content validation ok, 812 unit tests pass, e2e 688 pass, production build ok, `pnpm audit --prod` shows 3 moderate and no high advisories.
- Rollback revisions (live, 100% traffic): adivas-education 00206-yep, adivas-engineering 00128-tow, adivas-tcps 00014-xoy. Migrations 062 and 063 are additive, so rolling back the code is safe.

## Module-video kill switch
`MODULE_VIDEOS_ENABLED` (lib/features.ts), unset = OFF. Only `1/true/yes/on` turns it on. While off:
- `/api/video` and `/admin/videos` return 404 on every site (proxy.ts, plus the route itself).
- No YouTube in any page policy. next.config.mjs never lists it; proxy.ts adds the video policy only on `/learn/course/<id>` and `/admin/videos` while on (checked on a production build).
- The learner course page makes no video request (`/api/learn?op=course` returns `moduleVideos`), the dashboard summary does not read video tables, and the staff "Module videos" link is hidden from the sidebar, search and top bar (`/api/portal` returns `features.moduleVideos`).
- To switch on later: `gcloud run services update adivas-education --region asia-south2 --update-env-vars MODULE_VIDEOS_ENABLED=1` (a new revision; no rebuild). Tests: tests/features.test.mjs, proxy.test.mjs, public-cache.test.mjs.

## Live sessions without Google credentials
Staff-only operations in `/api/ops` (schedule-meet etc.). With no `LIVE_GOOGLE_SA_JSON` in production, scheduling returns a readable 503 "not set up yet"; no screens call it and learners are untouched. Learner Join and attendance behave as before for hand-pasted links.

## Release 79 (LIVE at 100%, owner approved; rollback = release 78 revisions below)
New certificate PDF on the red-and-gold template (lib/certificate-pdf.ts; public/brand/certificate-a4-300dpi.jpg, certificate-logo.png): 300 dpi A4, vector name/course/ID/date (date as dd/mm/yyyy), no QR code, small "Verify at .../verify" note, signatures in the artwork, long course titles shrink to one line. Sample: docs/adivas/assets/certificate-sample.pdf.
Image release-20261024-79, digest sha256:9d83a12b91a2414ebacc86bf1b533c725501b4146ee201ba34633416c256e1bc; backup "before release 79"; no new migration (migrate jobs ran clean); 7 jobs pinned. Gate: tsc, 812 tests, e2e 688, build all green. Canaries: education 00210-bit, engineering 00132-xik, tcps 00018-hiq; school and corp smoke passed (school-smoke-89pc2, corp-smoke-g5pn4). Live is release 78 (education 00208-cam, engineering 00130-buk, tcps 00016-yey = rollback).

## Release 80 (2026-10-25)
Image release-20261025-80, digest sha256:e9ef51a7ad441d799d3a3f5ecf74de6c6d7899cc46bee8876383eed215c7d1a1; backup "before release-20261025-80"; migrations 064-067 applied to both DBs; 7 jobs pinned. Gate: typecheck, content validation, 814 unit tests, e2e, build all green. Live at 100%: education 00212-gem, engineering 00134-mih, tcps 00020-fug. Rollback: education 00210-bit, engineering 00132-xik, tcps 00018-hiq. Branch release-80. NOT run: gcp/scripts/retire-ai-content-design.mjs (needs an approved job run); fee for ai-workflow-automation (11,900) must be proposed in /admin/fees.

## Release 82 (2026-10-25)
Image release-20261025-82, digest sha256:09b710c3b504e5784ea0fbd73486c038a012503f5c057512b8cbd8aefdc30a35; backup "before release-20261025-82"; no new migration; 7 jobs pinned. Gate: typecheck, content validation, 814 unit tests, 688 e2e, build all green. Live at 100%: education 00214-xal, engineering 00136-tus, tcps 00022-nup. Rollback: education 00212-gem, engineering 00134-mih, tcps 00020-fug. Contains: school home redesign (hero proof cards, learning routes, three promises ledger, portfolio wall, Skill Challenge hero button, quick links removed, one-accent finder chips). Release 81 image (release-20261025-81) was built but never deployed.

## Release 83 (2026-10-25)
Image release-20261025-83, digest sha256:1f750533db821c0b5d9c4c05a9d6503dc898275691aaf5dce74a8ca7fb96b001; backup "before release-20261025-83"; no new migration; 7 jobs pinned. Gate: typecheck, content validation, 820 unit tests, 688 e2e, build all green (the e2e course-page word limit was raised from 700 to 800, documented in the test). Live at 100%: education 00216-sab, engineering 00138-daz, tcps 00024-guv. Rollback: education 00214-xal, engineering 00136-tus, tcps 00022-nup. Contains: copy/selection/print guard and learner watermark, 'What you will ship' and 'Roles and skills' on course pages, roles/skills lines on course cards, quiz submits without a confirm prompt, courses screen sort/chips/sticky filters, 14 course roles lines, animated hero orbit, dark hero height fixed.

## Release 85 (2026-10-25; contains release 84 and 85 work)
Image release-20261025-85, digest sha256:64bca1beb938e53bec2870086731d400dfa88bc9f32bebb430fad6e385c6f404; backup "before release-20261025-85"; no new migration; 7 jobs pinned. Gate: typecheck, content validation, 831 unit tests, 691 e2e (includes the automated-access checks), build all green. Live at 100%: education 00218-suw, engineering 00140-luq, tcps 00026-yux. Rollback: education 00216-sab, engineering 00138-daz, tcps 00024-guv. Contains: professional roles per course with AmbitionBox market pay (docs 53), Careers section replacing Roles and skills, courses screen premium theme, robot-head shape in the corporate hero, automated-access filter (lib/bot-filter.ts; BOT_FILTER=off disables it; scrapers get 403, search engines and previews are allowed, 120 page views a minute per address). Note: curl without a browser user-agent now gets 403 on public pages, so use a browser user-agent when checking by hand.

## Release 88 (2026-10-27)
Image release-20261027-88, digest sha256:32267e73e9e519786d17c9093986c9785cc3f765371c8c16eca3534d2e3bfc6f; backup "before release-20261027-88"; no new migration; 7 jobs pinned. Gate: typecheck, content validation, 819 unit tests, 643 e2e, build all green. Live at 100%: education 00224-xab, engineering 00145-deb, tcps 00028-zav. Rollback: education 00222-goc, engineering 00142-vas, tcps 00026-yux. Contains (branch release-88, on top of 86 and 87): new school site and common ui.css design system v2, programmes catalogue and Learning Paths, programme "Modern Software Engineering with AI" (fee 55,000), placement/passport/resume/recruiter tools retired (old links redirect, database tables untouched), inside-page components, restyled enquiry forms, header redesign. Home word cap (600) respected by trimming copy.

## Release 89 (2026-10-28)
Image release-20261028-89b, digest sha256:9a7a60d6eee9393b3361417ca66f8cbd6fc8d3c497637461b0365a62537c3d60; backup "before release-20261028-89"; migration 068 (full-stack course titles); 7 jobs pinned. Gate: typecheck, 821 unit tests, 641 e2e, build all green. Live at 100%: education 00227-por, engineering 00148-qex, tcps 00031-xok. Rollback: education 00224-xab, engineering 00145-deb, tcps 00028-zav. Contains: premium header and hero network graphic, learning routes cards, compact course/programme cards, Agentic Software Engineering (final curriculum edition 2.2, 16 weeks, 192 h) as the only public programme with a gated brochure (/api/brochure, content/brochures/), week-by-week plan and course syllabus for enrolled learners only (no public syllabus PDF), two full-stack course renames, sticky WhatsApp button removed, dark-text fixes, content studio search and filters. The school smoke job's embedded SMOKE script was rewritten for these behaviours (it is stored as the SMOKE env var of adivas-school-smoke).

## Release 90 (2026-10-28)
Image release-20261028-90, digest sha256:38f828510f85f421b42ae7e78ccd4d63f56c516265b54101a709eaa07170af50; backup "before release-20261028-90"; no new migration; 7 jobs pinned. Gate: typecheck, 822 unit tests, 641 e2e, build all green; both smoke jobs passed. Live at 100%: education 00229-tih, engineering 00150-xov, tcps 00033-pil. Rollback: education 00227-por, engineering 00148-qex, tcps 00031-xok. Contains: programme page with one brochure action (side-panel button opens the contact form in a dialog), status tags and curriculum note removed, programme fee set to 45,000 and not shown publicly (kept in lib/programmes.data.json), footer and contact hours on separate lines.

## Release 91 (2026-10-28)
Image release-20261028-91, digest sha256:dc657d517accea38e25d765bc0fbd3040eba8fb69650bb31643eeb7655878494; backup "before release-20261028-91"; no new migration; 7 jobs pinned. Gate: typecheck, 822 unit tests, 641 e2e, build all green; both smoke jobs passed. Live at 100%: education 00231-suf, engineering 00152-tol, tcps 00035-tix. Rollback: education 00229-tih, engineering 00150-xov, tcps 00033-pil. Contains: Agentic Software Engineering curriculum edition 2.3 (customer practice sessions, CSV import lab; new fee-free brochure in content/brochures/), TCPS site with the transparent logo (public/brand/tcps-logo.png), yellow-and-navy theme and redesigned search field. Open: the curriculum document still states a 55,000 core fee while the site data holds 45,000 (not shown publicly); owner to confirm.

## Release 92 (2026-11-01)
Image `release-20261101-92`. Revisions: education 00233-hav, engineering 00154-tic, tcps 00037-bec (rollback 00231-suf / 00152-tol / 00035-tix). No migration.
Brochure download fix (trap field), error handling (offline banner, busy, rate-limit and timeout messages, static `public/outage.html`), Agentic programme on Academic Design V2.0 (208 h, 4 weighted assessments), fee 49,900 kept off the public site, new brochure.

## Release 93 (2026-11-01)
Image `release-20261101-93`. Revisions: education 00235-mec, engineering 00156-sul, tcps 00039-qem (rollback 00233-hav / 00154-tic / 00037-bec). No migration.
Teaching files can be replaced and deleted; enquiry-only data can be erased from Admin, Data requests; school home redesigned (programme card, facts strip, live and classroom band, quiet brochure link); programme titled "Agentic Software Engineering"; brochure success state; content studio redesign (list and cards, versions timeline, stepper, guided editor).

## Release 94 (2026-11-01)
Image `release-20261101-94`. Revisions: education 00237-lom, engineering 00158-jil, tcps 00041-sil (rollback 00235-mec / 00156-sul / 00039-qem). Migrations 069 and 070.
Catalogue (courses and programmes together); programmes in the Content studio with draft, review and publish; programme brochure upload; studio and Catalogue theme; course and programme page redesign (monthly instalments over 10,000, no total hours); contact page; scrollbars and tap targets; TCPS phone search fix; review fixes.

## Release 95 (2026-11-02)
Image `release-20261102-95`. Revisions: education 00239-dor, engineering 00160-vuf, tcps 00043-hit (rollback 00237-lom / 00158-jil / 00041-sil). No migration.
Flare colour theme for the school, learner and staff screens; home page redesign; wide, short hero with a compact programme panel.

## Release 96 (2026-11-03)
Image `release-20261103-96` (sha256:8d8fbed9830d73c015a06ab60c25b3739304d213c418b422757569d8144af915). Revisions: education 00241-biw, engineering 00162-yir, tcps 00045-kax (rollback 00239-dor / 00160-vuf / 00043-hit). Migrations 071–075 (finance tables, no grants) applied by both migrate jobs; backup "before release 96 (finance migrations 071-075)".
Home picker fix (hidden programmes no longer 404) and the merged company finance code (inert: no finance service, no grants). Note: `/finance` on the school host serves the page shell only ("Loading your balances…"); data needs finance access.
Next (not deployed): all 48 Agentic Software Engineering sessions stored per week and shown under "Session by session"; PDF wording aligned.

## Finance service (2026-11-03)
Cloud Run `adivas-finance` (rev 00001-fnc, image of release 96, `APP_SURFACE=finance`, ingress internal-and-cloud-load-balancing, max 3 instances, same Cloud SQL/app role and MFA secret). Load balancer: NEG `adivas-finance-neg`, backend `adivas-finance-backend` (policy `adivas-edge`), managed cert `adivas-cert-finance` on `adivas-https-proxy`, URL-map host rule `finance.techadivas.com` → path matcher `finance`. `adivas-education` rev 00129-qn6 added `EDUCATION_URL` and `FINANCE_URL`. No `finance_access` grants exist yet: nobody can open the data until the MD's real school user ID is granted through a reviewed change. Rollback: remove the host rule, then the service.

## Release 97 (2026-11-03)
Image `release-20261103-97` (sha256:e172570cc50501e2414a57b92df1662c09c3a049856fbeb3451d283cba9d3eba). Revisions: education 00245-giw, engineering 00164-tar, tcps 00047-zof, finance 00002-6dj (rollback 00241-biw / 00162-yir / 00045-kax / 00001-fnc). No migration; backup "before release 97".
All 48 Agentic Software Engineering sessions stored per week (the week-by-week plan stays off the public programme page by design); PDF wording aligned.
Finance access: one `finance_access` MD row was granted to the school Finance login and revoked the same day at the owner's request (history keeps both rows). No grants exist. The next change (committed, not deployed) removes "Company cash flow" from the school Finance login's menu; the MD/Director account still has to be named.

## Release 98 (2026-11-03)
Image `release-20261103-98` (sha256:09b0ae4efa23b806f6eb1270cf7a9661d700ff6b6a148d9db625f7d8943633a6). Revisions: education 00247-puj, engineering 00166-nuh, tcps 00049-hek, finance 00003-959 (rollback 00245-giw / 00164-tar / 00047-zof / 00002-6dj). No migration; backup "before release 98".
School Finance login no longer lists Company cash flow; Content studio shows the Programme label once. Company-finance grants (MD): m.achappan@techadivas.com and divyavanisri@techadivas.com (the latter must enrol MFA at first sign-in).

## Release 99 (2026-11-03)
Image `release-20261103-99` (sha256:cdb765043b8f54e81841839f8e501f6b4df48e26cb048702967d9b503a1b6919). Revisions: education 00249-wew, engineering 00168-wut, tcps 00051-fen, finance 00004-w2x (rollback 00247-puj / 00166-nuh / 00049-hek / 00003-959). Migration 076 (roles md, director, manager); backup "before release 99 (roles migration 076)". Gate: 654 e2e passed.
School sign-in asks for an authenticator code only for super admin and Finance; company cash flow asks for a code when opened (/learn/finance-verify step-up). New read-only roles: Managing director, Director, Manager (super admin assigns). Finance site: "Sign in" label, larger logo, new header and footer.
