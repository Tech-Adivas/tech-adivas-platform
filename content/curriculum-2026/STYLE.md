# ADIVAS 2026 curriculum: author guide

You are rewriting the **wording** of one course's syllabus, weekly plan, labs and capstone for ADIVAS (Tech Adivas, Madurai, Tamil Nadu). The current text is generic template text ("Demonstrate and independently apply X", "Weekly deliverable: X evidence"). The institute's own review marked every course for a quality pass. Your job is to replace it with specific, teachable, current content.

Your output is ONE file: `content/curriculum-2026/<id>.json` (the overlay). Read `content/curriculum-2026/briefs/<id>.json` first: it lists every module, every week (with its hours and which modules it covers), the lab ids, the lessons and practice-question skills that already exist, and related courses.

## What you may and may not change
- You write wording only. **Never** change week counts, hours, module order, ids (O1.., M1.., lab ids), or the number of anything. The merge script copies structure from the course file.
- Weeks that span two modules (see `weekSkeleton[].segments`) must cover both modules' topics in proportion to the minutes.
- Existing lessons (`existingLessonsToStayConsistentWith`) and practice-question skills (`questionSkillsAlreadyInBank`) already exist for some weeks. Make those weeks include those topics, so nothing contradicts the lessons or the question bank. **Every skill listed for a week must be visibly named in that week's title, theory, lab or checkpoint** (a short recap line is fine if it was first taught earlier); the check script verifies this.
- Related courses: `relatedCoursesInThisSubjectArea` lists siblings. A foundation course must not duplicate its advanced course; a combined programme covers the scope of its two parts as one continuous path; a diploma goes broader than a single-topic course; a higher or post-graduate diploma goes deeper than the diploma it follows. If a sibling's overlay already exists in `content/curriculum-2026/<sibling id>.json`, read it so yours is consistent (do not copy it, and do not edit it).
- Keep the published course name, level and hours in mind: a Beginner 48-hour course must not read like a degree; a 288-hour Advanced diploma must go deep.

## Quality bar (every item is checked by a script, then by a person)
- **Specific.** Name the real concept, tool feature, artefact or technique. Not "word and document workflows" but "Styles, headings, page numbers and a table of contents for a 5-page report". A reader should be able to teach the week from your text.
- **Progressive.** Week 1 starts from the stated prerequisites; later weeks build on earlier ones; the last weeks integrate and prepare the capstone. Say where revision and the checkpoint happen.
- **Distinct.** No two weeks may share a title, deliverable, lab or checkpoint. Theory topics must not repeat across weeks except for deliberate recap (keep recaps rare).
- **Practical.** Every week has a hands-on lab that fits its lab hours, uses synthetic, fictional or explicitly authorised data, and ends in a **deliverable a trainer can inspect** (a file, a repository, a screenshot with notes, a short report, a recorded demo, a configuration). Say what it contains.
- **Assessable.** Checkpoints are concrete (a 10-question check on X, a 5-minute demo of Y, a timed task Z, a trainer viva on W), not "trainer feedback".
- **Current for 2026 and the near future.** Teach the stable fundamentals first, then how work is actually done now: version control and cloud storage for collaboration, secure habits (passwords, MFA, phishing, backups, least privilege), accessibility basics, responsible and checked use of AI assistants where it genuinely helps (explain, draft, review, debug, and *verify*; privacy of data; limits and mistakes), automation of repetitive work, and documenting work. Put these where they fit the subject; do not bolt AI onto every week, and never present AI output as automatically correct.
- **Honest about change.** Do **not** state a software version, price, exam name, tax rate, legal rule or date unless you checked it in an official source during this task and listed that source. For fast-moving or regulated topics (GST, TDS, labour law, licences, certification syllabi, cloud service names and limits) teach the *concept and the method* and write "using the current official guidance" or "the current release", and add a line to `reviewNotes` for the academic team to validate.
- **No promises.** Never promise jobs, salary, placement, accreditation, government or university recognition, or an external certificate (Microsoft, Google, AWS, Oracle, Cisco, NSDC and similar). Do not say "certified by" or "official partner". `careerOutcomes` may say what the learner can *show* and *apply for*, in the form "prepares you to apply for entry-level roles such as ..." or "builds a foundation for ...".
- **English only.** No Tamil text here (Tamil is only for school-level practice questions, which you are not writing).
- **Plain voice.** Short sentences, concrete nouns, no hype ("cutting-edge", "world-class", "industry-ready", "master", "unleash"). Write for a trainer and a learner, not for marketing.
- **Safe.** For security, networking, hardware, electrical, chemistry-like or any risky topic: practice only in isolated labs or on equipment the learner owns or is authorised to use, with explicit consent and a written scope; include safe handling.

## Research
You may open official documentation to confirm what is current (WebFetch / WebSearch). `content/syllabus-source/adivas-2026-27.json` has a `sources` sheet of 16 official references the institute already checked; the course overlay's `sources` must contain 2 to 8 **official** pages (vendor documentation, standards bodies, government portals, language/project docs) that you actually opened this session, with `"checked": "2026-10-14"`. Never invent a URL. If you cannot open any page, stop and say so rather than guessing.

## File format
```json
{
  "id": "<course id>",
  "oneLineOutcome": "40-190 characters: what the learner can do at the end.",
  "prerequisites": ["1+ sentences, each 10-220 characters"],
  "tools": ["3-9 entries: tool and how it is used; prefer free or widely available options and say 'or an equivalent'"],
  "careerOutcomes": ["3-5 entries, no promises"],
  "outcomes": [{"id": "O1", "text": "25-200 chars, 'You can ...' style, one per module, ids exactly as in the brief"}],
  "modules": [{"id": "M1", "objective": "50-240", "units": ["Unit 1.1: specific topic", "Unit 1.2: ..."], "labBrief": "80-380", "evidence": "50-260", "assessment": "50-260, include the weighting if sensible"}],
  "weeks": [{"n": 1, "title": "12-90, unique", "theory": ["3-6 specific topics, 18-150 chars each"], "lab": "60-300", "deliverable": "35-220", "checkpoint": "35-220", "homework": "optional 25-220"}],
  "labs": [{"id": "<lab id from the brief, in order, capstone last>", "title": "", "brief": "80-380", "evidence": "40-260", "tools": "10-260", "rubric": "criteria with percentages, e.g. 'Correct result 40%; method and checks 30%; documentation 20%; explanation 10%'"}],
  "project": {"title": "", "problem": "90-460", "tasks": ["4-7 tasks"], "sampleInput": "30-360", "expectedOutput": "40-360", "rubric": [{"criterion": "", "weight": 25}], "extension": "optional"},
  "sources": [{"title": "", "url": "https://...", "checked": "2026-10-14"}],
  "reviewNotes": ["1+ things the academic team must validate before publishing"]
}
```
- `units`: 4 to 9 per module, each starting `Unit <module number>.<n>: ` (for module 3: `Unit 3.1: `, `Unit 3.2: `).
- `project.rubric` weights are whole numbers (at least 5 each) that add up to exactly 100; 4 to 6 criteria.
- The capstone lab (last entry) and the project describe the same integrated piece of work at two levels of detail.

## Process
1. Read the brief. Decide the learning story of the whole course (what the learner can do after each module, how weeks flow, where the capstone starts).
2. Open 2 to 4 official sources to confirm what is current for the subject.
3. Write the overlay file in one go (it is large; keep the JSON valid).
4. Run `node scripts/curriculum/apply.mjs --check <id>` from the repository root. Fix every reported problem and re-run until it prints `ok   <id>`. The check never writes course files.
5. Re-read your own text once as a trainer would: is each week teachable, distinct, and realistic for its hours? Fix anything vague.
6. Do not touch any other file. Report in 5 lines: what you wrote, sources opened, and the things the academic team should validate.
