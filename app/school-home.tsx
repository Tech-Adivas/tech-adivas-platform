import {ArrowUpRight, BookOpen, FlaskConical, BadgeCheck, MonitorCheck} from 'lucide-react';
import {EducationHeader, EducationFooter} from './education';
import {QuickContact} from './quick-contact';
import {PathFinder} from './path-finder-client';
import {finderCourses, startCards, oneLine} from '@/lib/finder-data';
import {OFFICE_ADDRESS, OPENING_HOURS} from '@/lib/site';

/** The four stages every course follows, one line each. */
const stages = [
  {i: BookOpen, t: 'Learn', d: 'Understand the idea.'},
  {i: FlaskConical, t: 'Practise', d: 'Apply it in guided labs.'},
  {i: BadgeCheck, t: 'Checkpoint', d: 'Check what you know.'},
  {i: MonitorCheck, t: 'Portfolio Project', d: 'Build work you can show.'},
];

/** The home page: five short sections and one main action, Find my course. */
export async function SchoolHome() {
  const [cards, courses] = await Promise.all([startCards(), finderCourses()]);
  return <>
    <EducationHeader />
    <main id="main" className="sh">
      <section className="rh" aria-labelledby="sh-h1"><div className="rh-in solo"><div className="rh-copy">
        <p className="rh-kicker">ADIVAS School of Future Technologies · Madurai</p>
        <h1 id="sh-h1">Advanced AI and<br /><em>full-stack engineering.</em></h1>
        <p className="rh-lede">Project-based courses taught in Madurai. Every course ends in a Portfolio Project you can show.</p>
        <div className="rh-cta"><a className="sh-btn red" href="#find" data-ev="cta_finder">Find my course <ArrowUpRight size={18} aria-hidden="true" /></a></div>
      </div></div></section>

      <section id="start" className="sh-sec" aria-labelledby="sh-start"><div className="sh-wrap">
        <p className="sh-eyebrow">Start here</p>
        <h2 id="sh-start">Six courses to begin with.</h2>
        <ul className="fr-grid">{cards.map(c => <li key={c.id}><a href={'/school/courses/' + c.id}><b>{c.title}</b><span>{oneLine(c.outcome, 80)}</span><em>{c.months} · {c.level}</em></a></li>)}</ul>
        <p className="sh-sub"><a href="/school/courses">See all courses</a></p>
      </div></section>

      <section id="find" className="sh-sec sh-alt" aria-labelledby="sh-find"><div className="sh-wrap">
        <h2 id="sh-find">Not sure? Find my course.</h2>
        <PathFinder courses={courses} name="home" />
      </div></section>

      <section className="sh-sec" aria-labelledby="sh-learn"><div className="sh-wrap">
        <h2 id="sh-learn">How you learn.</h2>
        <ol className="sh-stages">{stages.map(s => <li key={s.t} className="sh-stage"><s.i size={28} strokeWidth={1.7} aria-hidden="true" /><h3>{s.t}</h3><p>{s.d}</p></li>)}</ol>
        <p className="sh-sub sh-after">An ADIVAS certificate, not a job guarantee. Fees are on each course page; if none is shown, ask a counsellor.</p>
      </div></section>

      <section className="sh-sec sh-alt" aria-labelledby="sh-visit"><div className="sh-wrap sh-visit"><div>
        <h2 id="sh-visit">Visit us in Madurai.</h2>
        <address>{OFFICE_ADDRESS.line1}<br />{OFFICE_ADDRESS.line2}<br />{OFFICE_ADDRESS.line3}</address>
        <dl className="sh-hours" aria-label="Opening hours">{OPENING_HOURS.map(h => <div key={h.days}><dt>{h.days}</dt><dd>{h.label}</dd></div>)}<div><dt>Sunday</dt><dd>Closed</dd></div></dl>
        <QuickContact />
      </div></div></section>
    </main>
    <EducationFooter />
  </>;
}
