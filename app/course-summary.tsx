import type {CourseContent} from '@/lib/course-content';
import {publicCourseOverview} from '@/lib/public-course-overview';
import './course-overview.css';
import './course-ship.css';
import {FolderGit2, Compass} from 'lucide-react';
import {courseRoles} from '@/lib/career-market';

const tierLabel = {school: 'Young learners', college: 'College students and graduates', professional: 'Working professionals'} as const;

/**
 * What a visitor needs to decide, server-rendered: who it is for, what to know first, what you build, and each module with what you finish it with.
 * Built from the public overview only (lib/public-course-overview.ts). Weighting, rubric, FAQ and career-support detail stay in the signed-in learner view.
 */
export function CourseSummary({content, showSchool = false}: {content: CourseContent; showSchool?: boolean}) {
  const o = publicCourseOverview(content), roles = courseRoles(content.id);
  return <section className="co" aria-label="What you will learn and build">
    <h2>Who it is for</h2>
    <ul>{content.audiences.filter(a => a.tier !== 'school' || showSchool).map(a => <li key={a.tier}><b>{tierLabel[a.tier]}:</b> {a.fit}</li>)}</ul>
    {o.prerequisites.length > 0 && <><h2>What to know first</h2><ul>{o.prerequisites.slice(0, 2).map(p => <li key={p}>{p}</li>)}</ul></>}
    {o.ship && <section className="ship" aria-labelledby="ship-h"><p className="ship-eyebrow"><FolderGit2 size={16} aria-hidden="true" /> Portfolio Project</p><h2 id="ship-h">What you will ship</h2>
      <h3>{o.ship.title}</h3>
      <div className="ship-grid"><div><h4>You start with</h4><p>{o.ship.start}</p></div><div><h4>You hand in</h4><p>{o.ship.deliver}</p></div></div>
      <h4>How you get there</h4><ol>{o.ship.tasks.map(x => <li key={x}>{x}</li>)}</ol></section>}
    <h2>What you learn</h2>
    <div className="co-modules">{o.modules.map((m, i) => <article key={m.title}><span className="co-number">{String(i + 1).padStart(2, '0')}</span><h3>{m.title}</h3><p>{m.concept}</p>{m.finish && <p className="co-finish"><b>You finish with:</b> {m.finish}</p>}</article>)}</div>
    {roles.length > 0 && <section className="ship roles" aria-labelledby="roles-h"><p className="ship-eyebrow"><Compass size={16} aria-hidden="true" /> Careers</p><h2 id="roles-h">Careers this course leads to</h2>
      <ul className="pay-list">{roles.map(r => <li key={r.title}><h3>{r.title}</h3>
        <p className="pay-main"><b>{r.typical}</b> a year <span>typical market range, {r.exp} experience</span></p>
        {r.start && <p className="pay-start">Starting band, {r.start.exp}: <b>{r.start.range}</b> a year</p>}
        <small><a href={r.href} rel="noopener noreferrer" target="_blank">{r.note}</a></small></li>)}</ul>
      <p className="roles-note">Market figures for each role across India. Your pay depends on your skills, employer and city.</p></section>}
    {o.draft && <small>Written for 2026 by Tech Adivas engineers · expert review in progress</small>}
  </section>;
}
