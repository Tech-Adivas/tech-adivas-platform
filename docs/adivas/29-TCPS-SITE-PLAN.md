# tcps.techadivas.com: separate diploma site (plan, 2026-10-23)

Owner decision: a separate site for the diploma courses; the ADIVAS school site stays entirely different, with no links or shared pages between them. Nothing here is built or deployed yet.

## Approach (lowest risk)
The app already runs several sites from one image, chosen by `APP_SURFACE` (`education`, `engineering`; see `proxy.ts`). Add a third surface, `tcps`, run as its own Cloud Run service from the same image. This keeps one codebase, one test gate and one release, with a clean URL and brand split. The two sites could share the database at first (separate tables per site are a later step if you want hard data separation).

## Course split
- Today `PUBLIC_HIDDEN` in `lib/taxonomy.ts` hides 22 diploma/PG ids from the school site: dca, dcad, doa-coa, das, ddtp, doas, dcht-ccht, dmo, dom, dim, dchnw, dse, ddn, dit, dcs, adse, hdse, pgdca-hdca, pgdom-mdom, pgdctt, pgdecom, hdim.
- New: a per-site list. School shows its own list; TCPS shows the diplomas plus the foundation programmes the owner names (Tally, C/C++, Core Java, Python beginner, AutoCAD, Office, Computer Basics, Hardware & Networking). The owner must confirm the TCPS list (the brief says about 48).
- Each course page, sitemap, robots, search and Ask answer filters by site, so a school visitor never sees a TCPS course and the reverse.

## Work list
1. `lib/taxonomy.ts`: site membership (`siteCourses(site)`); tests for no overlap leaks.
2. `proxy.ts`: `tcps` surface routes (home, courses, course pages, contact); block school-only pages.
3. TCPS home and brand: own colours and copy; wording for TCPS naming is an OWNER DECISION.
4. `app/sitemap.ts`, `app/robots.ts`, `lib/seo.ts`: per-site canonical URL, titles, JSON-LD (Course, EducationalOrganization, FAQPage), Madurai locality block.
5. Fees: show the existing fee per course; no new discounts, instalments or vouchers without real terms.
6. Lead capture: the existing contact and callback form, tagged with the site.
7. Infra (needs approval): Cloud Run service `adivas-tcps`, domain mapping and certificate for tcps.techadivas.com, `CANONICAL_URL`, smoke job for the new surface.
8. 301s: only if any TCPS course URLs on school.techadivas.com were indexed; the hidden courses already return not-found, so likely none.

## Owner decisions needed before building
1. Final TCPS course list and the exact brand name and wording.
2. Real fee terms, if any instalments or scholarships are to be shown.
3. Which claims are allowed (no "verified", no "practising engineers" without proof).
4. Shared or separate database.
