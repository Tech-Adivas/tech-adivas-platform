# Benchmark-then-revise guide (one programme per author)

ADIVAS is a technology skills institute in Madurai, India (school students, college students, working professionals). You benchmark ONE programme against respected institutes and official standards, then revise that programme's curriculum overlay using your own findings. Today is 2026-10-14. REFERENCE ONLY: paraphrase facts in your own words; never copy syllabus text, branding or marketing copy; never include fees or prices.

Read first: `content/curriculum-2026/STYLE.md` (honesty and quality rules, which still apply), the format example `docs/adivas/research/benchmark/core-java-foundation.md`, the programme's brief `content/curriculum-2026/briefs/<id>.json` (fixed structure) and its current overlay `content/curriculum-2026/<id>.json` (valid; passes the check).

## Part 1: benchmark, written to `docs/adivas/research/benchmark/<slug>.md`
Use WebFetch / WebSearch.
1. REFERENCES: find 4 to 6 comparable programmes from respected institutes and platforms (mix of Indian and global where they exist: government skill missions and NIELIT-style courses, IIT/NPTEL, university certificates and MOOCs, vendor learning paths, recognised training institutes). Per reference record: provider, programme, the URL you actually opened, stated duration, hours per week and total hours if shown, level, main topics, assessment or project. Write "not stated" when it is not. Never invent figures; if you add several stated hours yourself, say you summed them.
2. STANDARDS AND MARKET: find the applicable official skill standard or job-role framework (for example NSQF / National Qualifications Register qualification packs, sector skill council materials, vendor skill outlines, W3C, OWASP, NIST, BIS or ISO) and any dated skills-demand source from a reputable body. Quote a number only with its source URL and date. If a page will not open, say so.
3. COMPARISON: table of ADIVAS versus references (total hours, calendar duration, hours per week, topics, assessment or project). List topics ADIVAS covers that references do not, topics references cover that ADIVAS misses, and anything outdated for 2026 and the near future.
4. RECOMMENDATION: keep, lengthen or shorten total hours? Is the standard-pace calendar duration reasonable (and for which learners: school, college, working)? Which pace options (standard, intensive, weekend) and what weeks they imply by simple arithmetic? Topics to add, move or drop. A confidence level (high, medium, low) and why.
5. UNVERIFIED: everything you could not confirm.
Start the file with the date, method and limits (a text-only fetcher, no browser; many official pages will not open).

## Part 2: revise the overlay using your own benchmark
EDIT `content/curriculum-2026/<id>.json` so weekly plans, units, labs and capstone reflect the benchmark: add modern or missing topics inside the existing hours by tightening repeated practice; move topics to the right week; make weeks richer and more specific where the references go deeper.

WORKING METHOD (important): other authors run in parallel and share the scratch area, so use YOUR OWN folder `/private/tmp/work-<id>/` for every scratch file. Build the complete new overlay as valid JSON there, copy it over the overlay in ONE step only when complete, then run `node scripts/curriculum/apply.mjs --check <id>` from the repository root; if it fails, fix and re-copy. Never leave the overlay half-edited or failing. Keep a backup copy of the original in your folder first.

HARD RULES: do NOT change week count, hours, module count or order, ids, lab ids or outcome ids. Every question-bank skill listed in the brief must stay visibly named in its week. Keep every lint rule in STYLE.md. No software versions, prices, tax rates or legal rules unless you opened an official page. No job, placement, accreditation or external-certificate promises. English only. Do not copy any institute's text. For risky topics (security, hardware, electrical) authorised, isolated, supervised practice remains mandatory.
Add to `reviewNotes` one line on what you changed because of the benchmark and one line listing benchmark hours or weeks recommendations NOT applied (the institute decides those). Add to `sources` only pages you actually opened now (max 8 in total).

Touch only the benchmark file and the overlay. Final report: 6 lines max, headline recommendation on hours and weeks first.
