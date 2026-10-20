/**
 * Questions held back from public pages (Skill Challenge, course-page skill trial) until a reviewer fixes or approves them.
 * Nothing is deleted: the items stay in their course files and in past attempt records. To release an item, remove its line here.
 * Added 2026-10-18 from the course and question-bank audit (docs/adivas/42-COURSE-REVIEW.md).
 */
export type HeldQuestion = {course: string; id: string; reason: string; flagged: string};
export const quarantine: HeldQuestion[] = [
  {course: "ai-productivity", id: "school-1", reason: "School-level item repeats the college wording (college-1); needs an age-appropriate rewrite", flagged: "2026-10-18"},
  {course: "ai-productivity", id: "school-2", reason: "School-level item repeats the college wording (college-2); needs an age-appropriate rewrite", flagged: "2026-10-18"},
  {course: "ai-productivity", id: "school-3", reason: "School-level item repeats the college wording (college-3); needs an age-appropriate rewrite", flagged: "2026-10-18"},
  {course: "ai-productivity", id: "school-4", reason: "School-level item repeats the college wording (college-4); needs an age-appropriate rewrite", flagged: "2026-10-18"},
  {course: "ai-workflow-automation", id: "school-1", reason: "School-level item repeats the college wording (college-1); needs an age-appropriate rewrite", flagged: "2026-10-18"},
  {course: "ai-workflow-automation", id: "school-2", reason: "School-level item repeats the college wording (college-2); needs an age-appropriate rewrite", flagged: "2026-10-18"},
  {course: "ai-workflow-automation", id: "school-3", reason: "School-level item repeats the college wording (college-3); needs an age-appropriate rewrite", flagged: "2026-10-18"},
  {course: "ai-workflow-automation", id: "school-4", reason: "School-level item repeats the college wording (college-4); needs an age-appropriate rewrite", flagged: "2026-10-18"},
  {course: "ai-for-teachers", id: "school-1", reason: "School-level item repeats the college wording (college-1); needs an age-appropriate rewrite", flagged: "2026-10-18"},
  {course: "ai-for-teachers", id: "school-2", reason: "School-level item repeats the college wording (college-2); needs an age-appropriate rewrite", flagged: "2026-10-18"},
  {course: "ai-for-teachers", id: "school-3", reason: "School-level item repeats the college wording (college-3); needs an age-appropriate rewrite", flagged: "2026-10-18"},
  {course: "ai-for-teachers", id: "school-4", reason: "School-level item repeats the college wording (college-4); needs an age-appropriate rewrite", flagged: "2026-10-18"},
  {course: "ai-content-design", id: "school-1", reason: "School-level item repeats the college wording (college-1); needs an age-appropriate rewrite", flagged: "2026-10-18"},
  {course: "ai-content-design", id: "school-2", reason: "School-level item repeats the college wording (college-2); needs an age-appropriate rewrite", flagged: "2026-10-18"},
  {course: "ai-content-design", id: "school-3", reason: "School-level item repeats the college wording (college-3); needs an age-appropriate rewrite", flagged: "2026-10-18"},
  {course: "ai-content-design", id: "school-4", reason: "School-level item repeats the college wording (college-4); needs an age-appropriate rewrite", flagged: "2026-10-18"},
  {course: "ai-business-data-analysis", id: "school-1", reason: "School-level item repeats the college wording (college-1); needs an age-appropriate rewrite", flagged: "2026-10-18"},
  {course: "ai-business-data-analysis", id: "school-2", reason: "School-level item repeats the college wording (college-2); needs an age-appropriate rewrite", flagged: "2026-10-18"},
  {course: "ai-business-data-analysis", id: "school-3", reason: "School-level item repeats the college wording (college-3); needs an age-appropriate rewrite", flagged: "2026-10-18"},
  {course: "ai-business-data-analysis", id: "school-4", reason: "School-level item repeats the college wording (college-4); needs an age-appropriate rewrite", flagged: "2026-10-18"},
  {course: "rag-quality-evaluation", id: "school-1", reason: "School-level item repeats the college wording (college-1); needs an age-appropriate rewrite", flagged: "2026-10-18"},
  {course: "rag-quality-evaluation", id: "school-2", reason: "School-level item repeats the college wording (college-2); needs an age-appropriate rewrite", flagged: "2026-10-18"},
  {course: "rag-quality-evaluation", id: "school-3", reason: "School-level item repeats the college wording (college-3); needs an age-appropriate rewrite", flagged: "2026-10-18"},
  {course: "rag-quality-evaluation", id: "school-4", reason: "School-level item repeats the college wording (college-4); needs an age-appropriate rewrite", flagged: "2026-10-18"},
  {course: "ai-security-reliability", id: "school-1", reason: "School-level item repeats the college wording (college-1); needs an age-appropriate rewrite", flagged: "2026-10-18"},
  {course: "ai-security-reliability", id: "school-2", reason: "School-level item repeats the college wording (college-2); needs an age-appropriate rewrite", flagged: "2026-10-18"},
  {course: "ai-security-reliability", id: "school-3", reason: "School-level item repeats the college wording (college-3); needs an age-appropriate rewrite", flagged: "2026-10-18"},
  {course: "ai-security-reliability", id: "school-4", reason: "School-level item repeats the college wording (college-4); needs an age-appropriate rewrite", flagged: "2026-10-18"},
];
const held = new Set(quarantine.map(i => `${i.course}:${i.id}`));
export const isQuarantined = (courseId: string, questionId: string) => held.has(`${courseId}:${questionId}`);
