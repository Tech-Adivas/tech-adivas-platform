import type {CourseContent} from './course-content';
import {isQuarantined} from './quarantine';
/** Explicit public projection. Never pass a full course into a client component. */
export function publicCourseOverview(c: CourseContent) {
 const concise = (s:string, n=170) => s.length <= n ? s : s.slice(0,n).replace(/\s+\S*$/, '')+'…';
 return {
  outcome:c.oneLineOutcome, prerequisites:c.prerequisites, outcomes:c.outcomes.slice(0,6).map(o=>o.text),
  // `finish`: what the learner has made by the end of the module (the deliverable of its last week that no other module shares, first sentence only; a week shared by two modules is a hand-over week and belongs to neither). The weekly plan itself stays private.
  modules:c.modules.map(m=>{const own=c.weeks.filter(w=>m.weeks.includes(w.n)&&c.modules.filter(x=>x!==m&&x.weeks.includes(w.n)).length===0),last=(own.length?own:c.weeks.filter(w=>m.weeks.includes(w.n))).sort((a,b)=>a.n-b.n).pop();const first=(last?.deliverable||'').trim().split(/(?<=[.;])\s/)[0];return {title:m.title, concept:concise(m.objective), finish:first?concise(first.replace(/[.;]$/,''),150):''};}),
  concepts:c.weeks.map(w=>({week:w.n,title:concise(w.title,110),concept:concise(c.outcomes.find(o=>o.id===w.outcomes[0])?.text || c.oneLineOutcome)})),
  samples:c.lessons.filter(l=>!l.id||l.sample).slice(0,2).map(l=>({week:l.week,title:l.title,explain:l.explain,worked:l.worked})),
  trial:['school','college','professional'].filter(t=>c.audiences.some(a=>a.tier===t)).flatMap(t=>c.questions.filter(q=>q.tier===t&&!isQuarantined(c.id,q.id)).slice(0,1)),
  // The first project as a brief: what you start with, the steps, what you hand in. The rubric and the extension stay in the signed-in view.
  ship:c.projects[0]?{title:c.projects[0].title,start:concise(c.projects[0].sampleInput,110),tasks:c.projects[0].tasks.slice(0,3).map(t=>concise(t,90)),deliver:concise(c.projects[0].expectedOutput,120)}:null,
  project:c.projects[0]?.title || 'Reviewed practical portfolio',draft:c.status!=='approved',reviewed:c.status==='approved'?c.reviewed||'':'',
  // Added for the course page template. Tools and the names (never the weights) of what is assessed are public; marks, rubric detail and pass rules stay in the signed-in view.
  tools:c.tools, assessedBy:(c.assessmentBlueprint?.rubric||[]).map(r=>r.criterion), version:c.version,
  hours:(()=>{const t=c.weeks.reduce((a,w)=>a+(w.hours||0),0);return t>0?Math.round(t):null})(),
  hoursSplit:(()=>{if(!c.weeks.length||!c.weeks.every(w=>typeof w.theoryHours==='number'&&typeof w.labHours==='number'))return null;return {theory:Math.round(c.weeks.reduce((a,w)=>a+(w.theoryHours||0),0)),lab:Math.round(c.weeks.reduce((a,w)=>a+(w.labHours||0),0))}})()
 };
}
export type PublicCourseOverview = ReturnType<typeof publicCourseOverview>;
