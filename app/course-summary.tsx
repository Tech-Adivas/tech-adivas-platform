import type {CourseContent} from '@/lib/course-content';
import {publicCourseOverview} from '@/lib/public-course-overview';
import {oneLine} from '@/lib/finder-data';
import './course-overview.css';

const tierLabel = {school: 'Young learners', college: 'College students and graduates', professional: 'Working professionals'} as const;

/**
 * What a visitor needs to decide, server-rendered: who it is for, what to know first, what you build, and each module with what you finish it with.
 * Built from the public overview only (lib/public-course-overview.ts). Weighting, rubric, FAQ and career-support detail stay in the signed-in learner view.
 */
export function CourseSummary({content}: {content: CourseContent}) {
  const o = publicCourseOverview(content), project = content.projects[0];
  return <section className="co" aria-label="What you will learn and build">
    <h2>Who it is for</h2>
    <ul>{content.audiences.map(a => <li key={a.tier}><b>{tierLabel[a.tier]}:</b> {oneLine(a.fit, 100)}</li>)}</ul>
    {o.prerequisites.length > 0 && <><h2>What to know first</h2><ul>{o.prerequisites.slice(0, 2).map(p => <li key={p}>{oneLine(p, 110)}</li>)}</ul></>}
    {project && <><h2>What you build</h2><p><b>{project.title}.</b> {oneLine(project.problem, 110)}</p></>}
    <h2>What you learn</h2>
    <div className="co-modules">{o.modules.map((m, i) => <article key={m.title}><span className="co-number">{String(i + 1).padStart(2, '0')}</span><h3>{m.title}</h3><p>{oneLine(m.concept, 80)}</p>{m.finish && <p className="co-finish"><b>You finish with:</b> {oneLine(m.finish, 90)}</p>}</article>)}</div>
    <small>{o.draft ? 'Written for 2026 by Tech Adivas engineers · expert review in progress' : `Approved for delivery${o.reviewed ? ` on ${o.reviewed}` : ''} · next review within 12 months`}</small>
  </section>;
}
