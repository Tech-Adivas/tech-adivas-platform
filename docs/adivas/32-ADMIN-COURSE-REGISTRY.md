# Admin course registry

Screen `/admin/courses`, API `/api/courses`, code `lib/courses.ts`. For the Academic head and the Super administrator (permissions `courses.read`, `courses.write`). Others get a refusal and see no buttons.

## What it is
The operational `courses` table that batches, fees, leads, enrolments, learners and content versions refer to. It is not the public catalogue: public pages, search and the sitemap keep reading `lib/catalogue.ts` and `lib/taxonomy.ts`.

## The list
Every database course with id, title, site (School, TCPS, Not shown, or Registry only for courses not in the catalogue), group and level, length in weeks and months, published fee (read only; change fees in Fees), on/off, and counts of learners, batches, leads and published content. Search, site filter and on/off filter.

## Create and edit
- Id: lowercase letters, digits, single hyphens; unique; never changes.
- Title, category, summary, weeks (1 to 104). The length label is made from the weeks, in months only.
- A new course is switched off and has fee 0. Switch it on when ready; propose its fee in Fees.
- Edits send the values the person was looking at; if another admin changed the course meanwhile the save is refused (409) with a message to reload.

## Deactivate and delete
- Deactivate sets active to 0; Reactivate reverses it.
- Delete permanently is a separate action. It needs the course id typed back, is refused for any course in `lib/catalogue.ts`, and is refused while any row references the course. References are found from the live schema (foreign keys to `courses`, columns named `course_id`, `interest_course_id`, `won_course_id`, and `course_ids` lists), and the refusal lists each table and count. The database foreign keys remain the last guard.

## Audit
Actions `course-create`, `course-update`, `course-deactivate`, `course-reactivate`, `course-delete`, with before and after summaries.

## Deployment note
`proxy.ts` blocks admin APIs on the engineering surface; `/api/courses` should be added to that list (the route also returns 404 itself when `APP_SURFACE=engineering`).
