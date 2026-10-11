# Tech Adivas and ADIVAS design review

Reviewed 11 October 2026. These are ten selected international benchmarks, not an objective ranking of the world's best websites. The review used official public page content and navigation structure. It did not include visual, conversion-rate or browser usability testing of those sites.

| Benchmark | Observable pattern | Adaptation for this website |
|---|---|---|
| [IBM](https://www.ibm.com/us-en) | Enterprise capabilities connected to business needs and responsible AI | Start the engineering conversation with the business task, constraints and human review. |
| [Accenture](https://www.accenture.com/en) | Capabilities, industries and client work have distinct entry points | Give engineering services and delivery approach clear navigation and direct project enquiries. |
| [Thoughtworks](https://www.thoughtworks.com/) | Engineering depth and practical problem framing | Explain scope, integration and maintainability in simple language. |
| [EPAM](https://www.epam.com/) | Software, cloud and data capabilities are easy to explore | Organise service options around useful systems and a relevant next conversation. |
| [Linear](https://linear.app/) | Product interfaces demonstrate the intake-to-delivery story | Use an original interactive architecture illustration; label it as illustrative. |
| [Coursera](https://www.coursera.org/) | Goal-led discovery alongside topic and programme search | Keep the education course finder and searchable catalogue connected to course guidance. |
| [edX](https://www.edx.org/) | Subjects and course facts support programme comparison | Add expandable study topics and duration using the actual TCPS catalogue; keep prices Admin-only. |
| [MIT OpenCourseWare](https://ocw.mit.edu/) | Learning materials can be explored before commitment | Offer a real public sample lesson before an enrolment discussion. |
| [Khan Academy India](https://india.khanacademy.org/) | Foundations and learner context shape the learning journey | Keep school, college and professional guidance distinct; explain the starting level. |
| [Pluralsight](https://www.pluralsight.com/) | Practical learning and assessments serve different jobs | Separate lessons, weekly evidence, private staff review and learner receipts. |

The adaptation column records our design judgement. No benchmark's commercial outcomes, clients, certifications or effectiveness claims are transferred to Tech Adivas.

## Design decisions

Engineering uses Sora headings, a practical systems illustration and a business-challenge selector. Education uses Lora headings, a warmer learning journey and catalogue starting points. Both use self-hosted Source Sans 3 for readable body copy. Navigation, contact journeys and data access remain separate.

The exact supplied ADIVAS logo geometry is retained. A CSS treatment displays it in white on a red badge; the favicon uses the same source in an SVG composition. The engineering wordmark remains the original supplied company logo. Contact details match the current company letterhead: 231, 1st Floor, Church Road, Anna Nagar, Madurai – 625020, Tamil Nadu, India; info@techadivas.com; +91 79044 90016.

Spacing uses a tighter section rhythm, clearer card boundaries and restrained colour. Course cards show authoritative topics, duration and learning weeks. Prices are fetched only by Admin from a protected server endpoint; shared catalogue data and Staff/Student projections contain no amounts. Enquiry choices carry context into the saved message, and the owner can review engineering leads in a separate private inbox. No invented testimonials, customers, job guarantees or financial returns are displayed.

## Defects addressed

The original CTA hover inherited a higher-specificity red navigation text rule. Both header CTA states now explicitly retain white text on a darker red background. The shared navigation disclosure closes on Escape, outside pointer interaction, leaving the header and desktop resizing. Its mobile panel attaches to the actual header height. Text-size preferences persist across page navigation.

Course search now includes topics and multiple search terms, updates its shareable URL, supports clearing filters and scrolls to a linked programme after filtering. Enquiries require server-validated contact consent and a phone number containing 7–15 digits. Success messages receive focus, and network failures show useful messages.

Learner logout/session changes clear private lesson and assessment state. The portal rechecks sessions when returning to the page, warns before losing unsaved answers and distinguishes consent, opening-date and closed-window restrictions. Learners still receive receipts only; reports remain restricted by server-side staff role and assignment.

The business inbox is restricted to the verified company owner on Sites. On GCP it uses a separate company account database on the engineering service. An institute administrator, trainer, counsellor or learner cannot read the Sites business inbox.

## Validation limits

Static CSS checks verify the cascade and minimum 4.5:1 contrast for header CTA text across default, hover, focus and active states. Worker/D1 regression tests cover rendered pages and private API boundaries. These checks are not a certification of WCAG compliance. A real browser review at 320, 768, 1024 and 1440 pixels, keyboard navigation, text zoom, assistive technology and touch interaction remains necessary before public launch.

Primary accessibility references: [W3C contrast minimum](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), [target size minimum](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html), and [disclosure navigation](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/examples/disclosure-navigation/).

GCP command and permissions references: [Cloud Run job updates](https://docs.cloud.google.com/sdk/gcloud/reference/run/jobs/update), [job execution overrides](https://docs.cloud.google.com/sdk/gcloud/reference/run/jobs/execute), and [PostgreSQL privileges](https://www.postgresql.org/docs/17/ddl-priv.html).

## Final role and engineering corrections

Removed both public experience/leadership blocks. Public navigation now explains Common/public, Student, Staff and Admin access at `/school/access`; one institute sign-in routes to the appropriate dashboard. Teaching and career guidance remain scoped Staff responsibilities. Admin account forms expose three roles and a conditional Staff responsibility selector. Course prices are available only under Admin → Course prices, including before catalogue initialization.

Engineering now includes enquiry privacy, consent links and persistent, keyboard-focusable service/solution panels with valid ARIA references. The architecture/solution illustrations remain explicitly illustrative. Marketing pages, links, anchors and API boundaries are checked in the isolated Worker test suite; live browser acceptance remains pending. Moodle is planned as a separate PHP service, not already integrated; see `MOODLE-INTEGRATION.md`.

## Screenshot-driven responsive corrections

The oversized sign-in introduction was removed in favour of a compact account card. False session-expiry messages on anonymous entry and deliberate logout were corrected. Information links wrap with explicit gaps. Dashboard content starts at the top; public course cards no longer stretch around a removed price area. Private prices use readable rows and complete loading/search/empty/error states. Header and grid sizing respond to enlarged text. The findings and verification limits are recorded in `RESPONSIVE-REVIEW.md`.
