import type {CourseContent} from './course-content';
import {isQuarantined} from './quarantine';
/** Explicit public projection. Never pass a full course into a client component. */
export function publicCourseOverview(c: CourseContent) {
 const concise = (s:string, n=170) => s.length <= n ? s : s.slice(0,n).replace(/\s+\S*$/, '')+'…';
 return {
  outcome:c.oneLineOutcome, prerequisites:c.prerequisites, outcomes:c.outcomes.slice(0,5).map(o=>o.text),
  modules:c.modules.map(m=>({title:m.title, concept:concise(m.objective)})),
  concepts:c.weeks.map(w=>({week:w.n,title:concise(w.title,110),concept:concise(c.outcomes.find(o=>o.id===w.outcomes[0])?.text || c.oneLineOutcome)})),
  samples:c.lessons.filter(l=>!l.id||l.sample).slice(0,2).map(l=>({week:l.week,title:l.title,explain:l.explain,worked:l.worked})),
  trial:['school','college','professional'].filter(t=>c.audiences.some(a=>a.tier===t)).flatMap(t=>c.questions.filter(q=>q.tier===t&&!isQuarantined(c.id,q.id)).slice(0,1)),
  project:c.projects[0]?.title || 'Reviewed practical portfolio',draft:c.status!=='approved',reviewed:c.status==='approved'?c.reviewed||'':''
 };
}
export type PublicCourseOverview = ReturnType<typeof publicCourseOverview>;
