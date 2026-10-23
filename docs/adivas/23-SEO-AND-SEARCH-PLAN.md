# Search and traffic audit, and the plan to rank

Audit date: 2026-10-21. Sites: `school.techadivas.com` (163 URLs in its sitemap) and `www.techadivas.com` (5 URLs).

## 1. The honest starting point
- **Nobody can promise "top 10".** Google ranks pages for specific searches, not websites in general. A realistic goal is top 10 for named, local, long-tail searches (for example "Tally course in Madurai") within 3 to 6 months, and the first page of local map results once Google Business Profile reviews build up. The plan below targets exactly that.
- **I have no search data.** I cannot see Google Search Console, Google Analytics or Google Ads, so I cannot tell you real search volumes, current rankings, or whether Google has indexed the site yet. A web search for the brand name found nothing, which is consistent with a new site but not proof (the search tool used is US-only and is not Google). **Step 1 below (Search Console) is what turns guesses into data.**
- **The site is technically healthy.** Lighthouse on a phone profile: the course page scores 100 / 100 / 100 / 100 (performance, accessibility, best practices, SEO); the home page 90 / 100 / 100 / 100. The gap to the first page is not technical: it is relevance wording, authority (reviews, listings, links) and content.

## 2. What the audit found

### The competition (what ranks for "X course in Madurai")
Searches for computer, Tally, DCA, data analytics, cyber security and hardware/networking courses in Madurai are won by three kinds of result:
1. **National training chains with one page per "course + city"**: ACTE, FITA Academy, Entri, CCBP, Networkers Home, WebAsha, CADD Centre. Their titles say the course, the city and "Updated 2026"; their pages show fees, duration, syllabus, placement claims and ratings.
2. **Listing sites**: Careers360, IndiaMART, Lyfskills, Collegedunia (aggregated institute and college listings with ratings).
3. **Local institutes with Google Business Profile ratings** (for example 4.5 to 5.0 stars from 55 to 2,700 reviews).

ADIVAS had none of the three signals: course pages titled only "Tally Prime + GST · ADIVAS", no fees, no ratings, no listings.

### Site crawl (`node scripts/seo-audit.mjs`, 163 pages)
| Finding | Severity | Status |
|---|---|---|
| 68 pages in the sitemap were `noindex` (the sign-in-only learner syllabus pages): Search Console reports these as errors | High | **Fixed**: removed from the sitemap |
| Every `<lastmod>` was the time of the request: search engines learn to ignore it | Medium | **Fixed**: only courses with a real content change date carry one |
| Course page titles had no keyword or city and were short (24 to 30 characters) | High | **Fixed**: "Tally Prime + GST course in Madurai (2 months) \| ADIVAS", unique for all courses, with the real course length in months in the description (hours are not shown publicly since 2026-10-22) |
| Bare address `school.techadivas.com/` redirected with a temporary (307) status | Medium | **Fixed**: permanent (308) |
| `/school/ai-pathways`: no canonical, duplicated brand in the title, same description as another page | High | **Fixed** |
| 6 other pages with weak titles (career, how-you-learn, routes, sample, privacy, contact) and a generic catalogue title | Medium | **Fixed** |
| No structured data on the course list and contact pages | Medium | **Fixed**: CollectionPage with ItemList; ContactPage with the school's address and phone |
| Cold starts: the first request after idle took 0.8 to 2 s (the service can scale to zero) | Medium | **Owner decision** (see 4) |
| Home page: largest content paint 3.2 s on a throttled phone (target 2.5 s) | Low | Open: speed tuning of the hero |
| `hreflang` / Tamil pages | Opportunity | Open (see 5) |

### Analytics
Before: anonymous counters for course views and clicks, and the admissions funnel. They could not say where visitors came from. Now: each browser session is counted once with a fixed **source** (Google, Bing, other search, social, WhatsApp, other site, paid, tagged campaign, direct) and a fixed **landing page** group; the admin overview shows "Where visits come from" and "Pages visitors start on". Still cookie-free, honours Do Not Track and Global Privacy Control, stores no addresses or campaign names.

## 3. Do these first (the owner's checklist; none can be done in code)
**Week 1: get real data**
1. **Google Search Console**: add `school.techadivas.com` and `www.techadivas.com` as properties. Easiest verification is a DNS TXT record at the domain host; alternatively give me the `google-site-verification` code and set `GOOGLE_SITE_VERIFICATION` on the service (already supported). Submit `https://school.techadivas.com/sitemap.xml` and `https://www.techadivas.com/sitemap.xml`. Within days it shows which pages are indexed, the real search words, impressions and average position.
2. **Bing Webmaster Tools**: import from Search Console; Bing also feeds DuckDuckGo and several AI assistants.
3. **Google Business Profile**: claim or create "ADIVAS School of Future Technologies", category *Computer training school* (secondary: *Training center*, *Vocational school*). Use exactly this address and phone, which the website already publishes: 231, 1st Floor, Church Road, Anna Nagar, Madurai 625020, Tamil Nadu; +91 79044 90016; Monday to Friday 9:30 AM to 8:00 PM, Saturday 9:30 AM to 6:00 PM, Sunday closed. Add the website link `https://school.techadivas.com/school`, photos of the centre, labs and classes, every course as a Service, and weekly Posts. **This is the biggest lever for the map results that appear above ordinary results for "computer courses in Madurai".**
4. **Reviews**: ask every finished learner and parent to review on Google (put the review link on the certificate email and on the thank-you page). Aim for 25 genuine reviews in 60 days. Never buy or write reviews: it breaks Google's rules and can remove the listing.

**Weeks 2 to 6: authority**
5. **Consistent listings (same name, address, phone)**: Justdial, Sulekha, IndiaMART, Lyfskills, Careers360 and Shiksha institute pages, Collegedunia, Facebook, Instagram, YouTube, LinkedIn. Link each to the school site.
6. **Links from real organisations**: the parent company site (TCPS IT Education Pvt Ltd), Tech Adivas corporate site, partner colleges and schools, local business associations, local news for events and results, and learner project showcases. Ten good local links outweigh hundreds of poor ones.

## 4. Decisions only you can make
- **Show fees.** Competitors show a price or range; "shared on request" loses clicks and trust. If you approve publishing a fee range per course, the page and the structured data can show it (`offers`), which also qualifies for richer search results.
- **Keep the school on a subdomain or move it under `www.techadivas.com/school`?** Search engines treat `school.` as a separate site, so authority earned by `www.` does not flow to it automatically. A move needs permanent redirects and care; keeping the subdomain is fine if links and reviews point at it from day one.
- **Always-on server.** Setting one minimum instance on the education service removes cold starts (costs a small steady amount; I can give the exact figure). It improves speed for visitors and for Google's crawler.
- **Digital marketing is not in the catalogue**, yet it is among the most searched course types in every city. Adding it (or not) is a business decision; I did not target keywords for courses you do not teach.
- **Tamil pages.** Many local searches are in Tamil ("கணினி படிப்பு மதுரை"). Tamil landing pages for the top ten courses would face far less competition; they need native-speaker review.

## 5. Keyword map: what each page should rank for
| Search | Target page | Page ready |
|---|---|---|
| computer courses in Madurai; technology courses Madurai | `/school/courses` (new title and description) | yes |
| Tally course in Madurai; Tally Prime GST course Madurai | `/school/courses/tally-prime-gst` | yes |
| DCA course in Madurai; diploma in computer applications Madurai | `/school/courses/dca` | yes |
| office automation course Madurai (DOA/COA, Office Productivity) | `/school/courses/doa-coa`, `office-office-skills-word-excel-powerpoint` | yes |
| computer hardware and networking course Madurai | `/school/courses/dcht-ccht`, `dchnw` | yes |
| data analytics course Madurai; Power BI course Madurai | `/school/courses/data-analytics-power-bi`, `advanced-excel-power-bi` | yes |
| python / java / full stack course Madurai | `/school/courses/python-*`, `core-java-*`, `mern-full-stack`, `java-full-stack-ai` | yes |
| cyber security / ethical hacking course Madurai | `/school/courses/cyber-security` | yes |
| AutoCAD course Madurai | `/school/courses/autocad` | yes |
| generative AI / AI course Madurai | `/school/courses/generative-ai`, `/school/ai-pathways` | yes |
| best computer training institute in Madurai | home page + Google Business Profile | needs reviews and links |

## 6. Content that earns long-tail traffic (next build)
Competitors rank with guides, not only course pages. Candidate guides, each answering one question and linking to the course page (all facts must come from the catalogue or be checked):
"DCA vs PGDCA: which is right for you", "Tally Prime vs Tally ERP 9", "Computer hardware and networking career in Madurai", "Python or Java for a first programming language", "Excel and Power BI skills employers ask for", "How to choose a computer course after Class 12". Add "Who is this course for", "What you will build", and a short FAQ block to each course page (FAQ markup already exists on 17 pages). Add review and rating markup only once real, verifiable reviews exist: invented ratings are a violation of Google's rules.

## 7. How to measure progress (weekly, 15 minutes)
| Where | What to watch | Healthy sign |
|---|---|---|
| Search Console, Pages | indexed pages vs 95 submitted course/route/audience pages | 90% or more indexed within 4 weeks |
| Search Console, Performance | impressions, clicks, average position, grouped by the queries in section 5 | impressions rising weekly; position under 20, then under 10 |
| Google Business Profile insights | searches, calls, direction requests, website clicks | rising; reviews count |
| Admin overview, "Where visits come from" | Google vs direct vs social vs WhatsApp | Google share rising |
| Admin overview, funnel | enquiries and counselling requests per 100 visits | stable or rising as traffic grows |
Targets to aim for (goals, not promises): 30 days: all pages indexed, Business Profile live with 10 reviews. 60 days: impressions for the Section 5 searches; first page-two positions. 90 days: top 10 for two or three of the least competitive searches (for example "DCHT course in Madurai", "AutoCAD course in Madurai"), and local map results appearing.

## 8. Tools in the repository
- `node scripts/seo-audit.mjs https://school.techadivas.com` crawls the sitemap and reports missing or duplicate titles and descriptions, canonicals, `noindex` in the sitemap, headings, social tags, structured data, images without alt text, thin pages, slow pages and identical `lastmod` dates. Run it after every release.
- Tests: `tests/seo-course.test.mjs` fails the build if a course title or description is duplicated, too long, or loses the city; and if the sitemap lists the sign-in-only syllabus pages or invents change dates. `tests/landing.test.mjs` covers the traffic-source codes.
- Lighthouse: `npx lighthouse https://school.techadivas.com/school --only-categories=performance,seo --form-factor=mobile`.
