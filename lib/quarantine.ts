/**
 * Questions held back from public pages (Skill Challenge, course-page skill trial) until a reviewer fixes or approves them.
 * Nothing is deleted: the items stay in their course files and in past attempt records. To release an item, remove its line here.
 * Added 2026-10-18 from the course and question-bank audit (docs/adivas/42-COURSE-REVIEW.md).
 */
export type HeldQuestion = {course: string; id: string; reason: string; flagged: string};
// 2026-10-20: the 28 school-level items in seven AI courses were rewritten for school learners (draft, awaiting the academic head's review) and released.
export const quarantine: HeldQuestion[] = [];
const held = new Set(quarantine.map(i => `${i.course}:${i.id}`));
export const isQuarantined = (courseId: string, questionId: string) => held.has(`${courseId}:${questionId}`);
