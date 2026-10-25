import type {CourseContent} from './course-content';
import {isQuarantined} from './quarantine';
/** Explicit public projection. Never pass a full course into a client component. */
export function publicCourseOverview(c: CourseContent) {
 const concise = (s:string, n=170) => s.length <= n ? s : s.slice(0,n).replace(/\s+\S*$/, '')+'…';
 return {
  outcome:c.oneLineOutcome, prerequisites:c.prerequisites, outcomes:c.outcomes.slice(0,5).map(o=>o.text),
  // `finish`: what the learner has made by the end of the module (the deliverable of its last week that no other module shares, first sentence only; a week shared by two modules is a hand-over week and belongs to neither). The weekly plan itself stays private.
  modules:c.modules.map(m=>{const own=c.weeks.filter(w=>m.weeks.includes(w.n)&&c.modules.filter(x=>x!==m&&x.weeks.includes(w.n)).length===0),last=(own.length?own:c.weeks.filter(w=>m.weeks.includes(w.n))).sort((a,b)=>a.n-b.n).pop();const first=(last?.deliverable||'').trim().split(/(?<=[.;])\s/)[0];return {title:m.title, concept:concise(m.objective), finish:first?concise(first.replace(/[.;]$/,''),150):''};}),
  concepts:c.weeks.map(w=>({week:w.n,title:concise(w.title,110),concept:concise(c.outcomes.find(o=>o.id===w.outcomes[0])?.text || c.oneLineOutcome)})),
  samples:c.lessons.filter(l=>!l.id||l.sample).slice(0,2).map(l=>({week:l.week,title:l.title,explain:l.explain,worked:l.worked})),
  trial:['school','college','professional'].filter(t=>c.audiences.some(a=>a.tier===t)).flatMap(t=>c.questions.filter(q=>q.tier===t&&!isQuarantined(c.id,q.id)).slice(0,1)),
  // The first project as a brief: what you start with, the steps, what you hand in. The rubric and the extension stay in the signed-in view.
  ship:c.projects[0]?{title:c.projects[0].title,start:concise(c.projects[0].sampleInput,110),tasks:c.projects[0].tasks.slice(0,3).map(t=>concise(t,90)),deliver:concise(c.projects[0].expectedOutput,120)}:null,
  // Roles and the skills this course assesses, from the course's own career lines and question skills. No salary or job-count figures.
  careers:c.careerOutcomes.slice(0,2).map(t=>concise(t,130)),
  skills:[...c.questions.filter(q=>!isQuarantined(c.id,q.id)).reduce((m,q)=>m.set(q.skill,(m.get(q.skill)||0)+1),new Map<string,number>())].filter(([k])=>!!k&&/^[\x20-\x7E]+$/.test(k)).sort((x,y)=>y[1]-x[1]).slice(0,6).map(([k])=>k),
  project:c.projects[0]?.title || 'Reviewed practical portfolio',draft:c.status!=='approved',reviewed:c.status==='approved'?c.reviewed||'':''
 };
}
export type PublicCourseOverview = ReturnType<typeof publicCourseOverview>;
