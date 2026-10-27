import type {CourseContent} from '@/lib/course-content';
import {publicCourseOverview} from '@/lib/public-course-overview';
import {Check} from 'lucide-react';
import {SectionNav} from './section-nav';

const tierLabel = {school: 'Young learners', college: 'College students and graduates', professional: 'Working professionals'} as const;
const weeksLabel = (w: number[]) => !w.length ? '' : w.length === 1 ? `Week ${w[0]}` : `Weeks ${Math.min(...w)}–${Math.max(...w)}`;

/** The section list a course page offers, in order. Exported so a test can check every public course can fill each section. */
export function specSections(content: CourseContent) {
  const o = publicCourseOverview(content);
  return [
    ['overview', 'Overview', content.audiences.length > 0],
    ['outcomes', 'Outcomes', o.outcomes.length > 0],
    ['project', 'Project', !!o.ship],
    ['syllabus', 'Syllabus', o.modules.length > 0],
    ['tools', 'Tools', o.tools.length > 0],
    ['assessment', 'Assessment', o.assessedBy.length > 0],
  ] as [string, string, boolean][];
}

/** The standard course specification, shared by every public course. A section with no data is left out. Built from the public projection only. */
export function CourseSpec({content, showSchool = false}: {content: CourseContent; showSchool?: boolean}) {
  const o = publicCourseOverview(content), sections = specSections(content).filter(s => s[2]);
  return <>
    <SectionNav items={sections.map(([id, label]) => [id, label] as [string, string])} />

    <section id="overview" className="ui-sec" aria-labelledby="h-overview"><h2 id="h-overview">Overview</h2>
      <div className="ui-two"><div className="ui-panel"><h3>Who it is for</h3><ul>{content.audiences.filter(a => a.tier !== 'school' || showSchool).map(a => <li key={a.tier}><b>{tierLabel[a.tier]}:</b> {a.fit}</li>)}</ul></div>
        {o.prerequisites.length > 0 && <div className="ui-panel"><h3>What to know first</h3><ul>{o.prerequisites.slice(0, 3).map(p => <li key={p}>{p}</li>)}</ul></div>}</div>
    </section>

    {o.outcomes.length > 0 && <section id="outcomes" className="ui-sec" aria-labelledby="h-outcomes"><h2 id="h-outcomes">What you will be able to do</h2>
      <ul className="ui-checks">{o.outcomes.map(x => <li key={x}><Check size={18} aria-hidden="true" /><span>{x}</span></li>)}</ul></section>}

    {o.ship && <section id="project" className="ui-sec" aria-labelledby="h-project"><h2 id="h-project">Portfolio project</h2>
      <div className="ui-project"><p className="ui-win" aria-hidden="true"><i /><i /><i /><em>portfolio-project/</em></p>
        <h3>{o.ship.title}</h3>
        <div className="ui-two"><div><h4>You start with</h4><p>{o.ship.start}</p></div><div><h4>You hand in</h4><p>{o.ship.deliver}</p></div></div>
        <h4>How you get there</h4><ol className="ui-order">{o.ship.tasks.map(x => <li key={x}>{x}</li>)}</ol></div></section>}

    {o.modules.length > 0 && <section id="syllabus" className="ui-sec" aria-labelledby="h-syllabus"><h2 id="h-syllabus">Syllabus</h2>
      <ol className="ui-mods">{o.modules.map((m, i) => <li key={m.title} className="ui-tl__item"><details className="ui-mod" open={i === 0}><summary><span className="ui-mod__n" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span><span className="ui-mod__t"><small>{weeksLabel(content.modules[i]?.weeks ?? [])}</small><b>{m.title}</b></span></summary>
        <div className="ui-mod__body"><p>{m.concept}</p>{m.finish && <p className="ui-mod__finish"><span>You finish with</span>{m.finish}</p>}</div></details></li>)}</ol>
    </section>}

    {o.tools.length > 0 && <section id="tools" className="ui-sec" aria-labelledby="h-tools"><h2 id="h-tools">Tools</h2><ul className="ui-toollist">{o.tools.map(t => <li key={t}><Check size={16} aria-hidden="true" /><span>{t}</span></li>)}</ul></section>}

    {o.assessedBy.length > 0 && <section id="assessment" className="ui-sec" aria-labelledby="h-assessment"><h2 id="h-assessment">How you are assessed</h2>
      <ul className="ui-tags">{o.assessedBy.map(x => <li key={x}>{x}</li>)}</ul>
      <p className="ui-hint">The marking scheme and certificate conditions are shared when you enrol.</p></section>}

    {o.draft && <p className="ui-note" role="note">Syllabus in review: written for 2026 by Tech Adivas engineers, expert review in progress. Topics and weeks may change before your batch starts.</p>}
  </>;
}
