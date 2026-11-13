# 56. Application walkthrough: gaps and improvements (2026-11-10, local demo, branch release-96)

Method: scripted walkthrough of the local demo as 10 roles (owner admin, super administrator, institute administrator, academic head, finance, counsellor, trainer, learner, school learner, parent): every screen reachable from each landing page, checking load, heading, errors, empty or stuck states and overflow. Public site re-checked against the 2026-10-31 audit (doc 55). Super administrator and finance signed in with the demo authenticator. Items marked "carried" come from docs 54 and 55 and were not re-tested.

## What the walkthrough found working
- 10 of 10 roles sign in; about 140 screens opened; no server errors, no script errors, no broken redirects.
- The "nan" and "NaN" hits in my first pass were false positives (the word "Finance"). Gradebook and attendance showed a loading state only while the dev server compiled; both render correctly when warm.

## A. Fix soon (verified)
| # | Item | Where | Why it matters |
|---|---|---|---|
| A1 | Sitemap has no /school/programmes URLs | /sitemap.xml | Not a bug: the programmes list and every programme page are marked noindex, so they stay out of the sitemap on purpose. Add them only when the owner decides to let search engines index programmes (doc 55 H3 predates the noindex) |
| A2 | Tap targets below 44 px on phones | footer links, ticker links, card title links, header buttons | Open from doc 55 (M4); ticker links are decorative but still counted |
| A3 | Learner sign-in page has no heading | /learn | Accessibility and SEO (doc 55 low item) |
| A4 | Screen-reader-only labels flagged as clipped at 360 px | search boxes | Cosmetic, but the audit stays noisy until the label style is changed |

## B. Empty or sparse screens (work as designed, but feel unfinished)
| # | Screen | What a learner sees | Improvement |
|---|---|---|---|
| B1 | Quizzes | "No quizzes are open for you right now." | Show upcoming and past quizzes, or the next one and its date |
| B2 | Mock interview | "Not switched on yet" | Hide from the menu until it is on, or add a short preview and a join-the-list action |
| B3 | My work, My fees | one line empty states | Add what to expect and who to contact |
| B4 | Learner home | course card only | Add next class, next deadline and progress in one strip |

## C. Missing features (carried from docs 54 and 55; confirm priority)
| # | Gap | Status |
|---|---|---|
| C1 | Online payment is mock only (Razorpay, Cashfree, Zoho Payments, Jodo are simulated); staff record real payments | needs a gateway decision and live keys |
| C2 | MFA is not enforced for institute administrator, administrator and academic head | held owner decision; these roles can edit fees and courses |
| C3 | No organisation (company, cohort) model, no SSO, no SCIM | needs a pilot corporate customer |
| C4 | ~~Teaching files cannot be replaced or removed~~ | Already built (replace and delete in the studio, with tests); doc 55 was out of date. Checked 2026-11-13 |
| C5 | ~~No erasure path for enquiry data~~ | Already built: staff can erase an enquiry (no account) from Data requests (`eraseEnquiryData`, with tests). Still open: a written retention period for enquiries and leads (owner decision) |
| C6 | placement_outcomes table is not covered by export and erasure | open since the placement removal; live-data check is paused |
| C7 | ~~Announcements cannot be edited; rooms cannot be deleted~~ | Done locally 2026-11-13: edit for announcements, delete for rooms never used by a class (used rooms are taken out of use instead) |
| C8 | No sign-in alerts for failed bursts or new-device staff sign-ins | doc 54 A8 |
| C9 | Online class links, recordings, email, WhatsApp and SMS delivery, the AI assistant and the virus scanner were never exercised locally | need provider keys; test on the live site with a test learner |
| C10 | Database high availability, penetration test, accessibility audit, Cloud Armor | held enterprise items |

## D. Content and trust gaps
| # | Item | Note |
|---|---|---|
| D1 | Five draft programme syllabi need trainer review; the Tamil reader check of PSDA and OSS English is pending | owner action, not code |
| D2 | Expert review of courses is "in progress" on the home page | wording stays until a named reviewer exists |
| D3 | No learner stories, no outcomes, no recognition claims | by decision (Option A, review by 2027-04-26); the home page therefore has little social proof, so add classroom photos, trainer profiles and sample work instead |
| D4 | Parent consent process for learners under 18 | needed before young-learner batches |

## E. Design and quality improvements
| # | Item |
|---|---|
| E1 | TCPS dark mode and phone width have never been checked by eye (doc 55 M6) |
| E2 | Page titles too long on TCPS course pages (up to 106 characters) |
| E3 | Search keyword aliases after the course renames (for example "genai") |
| E4 | Staff screens (admin, finance, trainer) use a different visual language from the new public site; the portal theme covers colours but not density or layout |
| E5 | Page weight: about 200 KB of JavaScript per public page; shared.css is 110 KB loaded everywhere |
| E6 | Learner sessions last 7 days with no idle timeout |

## F. Suggested order
1. A1 to A4 (half a day, no decisions needed).
2. B1 to B4 (learner experience, one day).
3. C4, C5, C7 (admin and privacy hygiene, two to three days).
4. Decisions needed from the owner: C1 gateway, C2 MFA scope, C3 pilot customer, D3 proof content.
