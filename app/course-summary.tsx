import type {CourseContent} from '@/lib/course-content';
import {publicCourseOverview} from '@/lib/public-course-overview';
import './course-overview.css';

const tierLabel = {school: 'Young learners', college: 'College students and graduates', professional: 'Working professionals'} as const;

/**
 * What a visitor needs to decide, server-rendered: who it is for, what to know first, what you build, and each module with what you finish it with.
 * Built from the public overview only (lib/public-course-overview.ts). Weighting, rubric, FAQ and career-support detail stay in the signed-in learner view.
 */
export function CourseSummary({content, showSchool = false}: {content: CourseContent; showSchool?: boolean}) {
  const o = publicCourseOverview(content), project = content.projects[0];
  return <section className="co" aria-label="What you will learn and build">
    <h2>Who it is for</h2>
    <ul>{content.audiences.filter(a => a.tier !== 'school' || showSchool).map(a => <li key={a.tier}><b>{tierLabel[a.tier]}:</b> {a.fit}</li>)}</ul>
    {o.prerequisites.length > 0 && <><h2>What to know first</h2><ul>{o.prerequisites.slice(0, 2).map(p => <li key={p}>{p}</li>)}</ul></>}
    {project && <><h2>What you build</h2><p><b>{project.title}.</b> {project.problem}</p></>}
    <h2>What you learn</h2>
    <div className="co-modules">{o.modules.map((m, i) => <article key={m.title}><span className="co-number">{String(i + 1).padStart(2, '0')}</span><h3>{m.title}</h3><p>{m.concept}</p>{m.finish && <p className="co-finish"><b>You finish with:</b> {m.finish}</p>}</article>)}</div>
    <small>{o.draft ? 'Written for 2026 by Tech Adivas engineers · expert review in progress' : `Approved for delivery${o.reviewed ? ` on ${o.reviewed}` : ''} · next review within 12 months`}</small>
  </section>;
}
