import {BookOpen, FlaskConical, BadgeCheck, MonitorCheck, ArrowRight, MapPin, Layers, Clock} from 'lucide-react';
import {EducationHeader, EducationFooter} from './education';
import {QuickContact} from './quick-contact';
import {PathFinder} from './path-finder-client';
import {WhatsAppCta, StickyWhatsApp} from './whatsapp-cta';
import {TrackView} from './track';
import {finderCourses, startCards} from '@/lib/finder-data';
import {publicCourses} from '@/lib/taxonomy';
import {durationLabel} from '@/lib/taxonomy';
import {OFFICE_ADDRESS, OPENING_HOURS, CONTACT_PHONE, CONTACT_PHONE_LABEL} from '@/lib/site';

/** An outcome line ended at a complete phrase: drops a trailing ellipsis and any dangling joining word, then closes with a full stop. */
const tidy = (s: string) => { let t = s.replace(/…$/, '').trim(); if (t.length > 84) { const head = t.slice(0, 96), comma = head.lastIndexOf(','); t = comma >= 40 ? head.slice(0, comma) : t.slice(0, 84).replace(/\s+\S*$/, ''); } for (let i = 0; i < 4; i++) t = t.replace(/[\s,;:]+(and|or|with|to|for|of|a|an|the|in|on|using|by|from)$/i, '').replace(/[,;:\s]+$/, ''); return /[.!?]$/.test(t) ? t : t + '.'; };

/** The four stages every course follows, one line each, matched to Learn, Practise, Build, Prove. */
const stages = [
  {i: BookOpen, t: 'Learn', s: 'Learn', d: 'Understand the idea.'},
  {i: FlaskConical, t: 'Practise', s: 'Practise', d: 'Apply it in guided labs.'},
  {i: MonitorCheck, t: 'Build', s: 'Portfolio Project', d: 'Build work you can show.'},
  {i: BadgeCheck, t: 'Prove', s: 'Checkpoint', d: 'Check what you know.'},
];
/** Three true differences, each one visible on the course pages. */
const different = [
  {t: 'Practice first', d: 'Guided labs, a Checkpoint and a Portfolio Project in every course.'},
  {t: 'Written by engineers', d: 'Courses are written by Tech Adivas engineers; expert review is in progress.'},
  {t: 'A person to ask', d: 'A counsellor in Anna Nagar confirms fee, batch and entry level with you.'},
];
/** Trust strip: facts counted from the course data only. */
function trustFacts() {
  const weeks = publicCourses.map(c => c.weeks).filter(w => w > 0).sort((a, b) => a - b);
  return [
    {i: Layers, v: String(publicCourses.length), l: 'courses'},
    {i: Clock, v: durationLabel(weeks[0]) + ' to ' + durationLabel(weeks[weeks.length - 1]), l: 'course length'},
    {i: MapPin, v: 'Anna Nagar, Madurai', l: 'our centre'},
  ];
}
const faqs = [
  {q: 'What does a course cost?', a: 'The published fee is on each course page. If none is shown, ask a counsellor for the fee.'},
  {q: 'Do I get a certificate or a job?', a: 'You get an ADIVAS institute certificate, not a job guarantee.', href: '/school/certificates', link: 'How certificates work'},
  {q: 'Which course should I start with?', a: 'Use Find my course above, or ask a counsellor on WhatsApp.', href: '/school/path', link: 'Find my course'},
];

/** The home page: hero, then short sections in the order a visitor decides: find a course, why ADIVAS, pathways, how you learn, projects, trust, questions, enquire. */
export async function SchoolHome() {
  const [cards, courses] = await Promise.all([startCards(), finderCourses()]);
  return <>
    <EducationHeader />
    <TrackView name="home_view" />
    <main id="main" className="sh">
      <section className="rh" aria-labelledby="sh-h1"><div className="container rh-in solo"><div className="row g-4 g-lg-5 align-items-center"><div className="col-12 col-lg-7 rh-copy">
        <p className="rh-kicker">ADIVAS School of Future Technologies</p>
        <h1 id="sh-h1">Don&rsquo;t Just Learn Technology.<br /><em><mark className="hl-mark">Build</mark> What the Industry Uses.</em></h1>
        <p className="rh-lede">Learn AI, Software Development, Data Analytics and Cloud through guided practice, real-world projects and practical skill assessments.</p>
        <div className="rh-cta">
          <WhatsAppCta kind="hero" label="Get Fees &amp; Batch Details" />
          <a className="sh-btn" href="/school/courses">Explore Courses</a>
        </div>
        <p className="rh-trust"><strong>Engineering-Backed Learning in Madurai.</strong> An educational initiative backed by Tech Adivas Software Solutions Pvt Ltd.</p>
        <p className="rh-modes">Classroom training in Anna Nagar, Madurai. Ask about online batches.</p>
      </div>
      <div className="col-12 col-lg-5"><aside className="rh-steps pr" aria-labelledby="sh-learn" data-ev="home-project-card">
        <p className="pr-bar"><span>PROJECT</span><span>Learner support app</span></p>
        <h2 id="sh-learn">Learn. Practise. Build. Prove.</h2>
        <p className="pr-status">Status: <b>Prove</b> pending</p>
        <ol className="sh-stages">{stages.map((s, i) => <li key={s.t} className={'sh-stage' + (i === 3 ? ' pending' : ' done')}><span className="pr-tick" aria-hidden="true">{i === 3 ? '' : '\u2713'}</span><div><h3>{s.t}</h3><p>{s.d}</p><small className="sh-stage-s">{s.s}</small></div><span className="sr-only">{i === 3 ? 'Pending' : 'Done'}</span></li>)}</ol>
      </aside></div>
      </div></div></section>

      <section className="ts" aria-label="At a glance"><div className="container"><ul className="ts-list">{trustFacts().map(f => <li key={f.l}><f.i size={20} aria-hidden="true" /><b>{f.v}</b><span>{f.l}</span></li>)}</ul></div></section>

      <section id="find" className="sh-sec sh-alt" aria-labelledby="sh-find"><div className="container sh-wrap">
        <p className="sh-eyebrow">Find my course</p>
        <h2 id="sh-find">Start with what you want to build.</h2>
        <PathFinder courses={courses} name="home" />
      </div></section>

      <section className="sh-sec" aria-labelledby="sh-why"><div className="container sh-wrap">
        <h2 id="sh-why">Why ADIVAS is different.</h2>
        <ul className="sh-why3 row g-4">{different.map((x, i) => <li key={x.t} className={"col-12 col-md-6 col-lg-4" + (i === 1 ? " is-ink" : "")}><div className="gz-tile"><h3>{x.t}</h3><p>{x.d}</p></div></li>)}</ul>
      </div></section>

      <section className="sh-sec sh-alt" aria-labelledby="sh-method"><div className="container sh-wrap">
        <h2 id="sh-method">Four stages in every course.</h2>
        <ol className="mt-track">{stages.map(s => <li key={s.t}><s.i size={20} aria-hidden="true" /><b>{s.t}</b><span>{s.d}</span></li>)}</ol>
      </div></section>

      <section id="start" className="sh-sec sh-alt" aria-labelledby="sh-start"><div className="container sh-wrap">
        <p className="sh-eyebrow">Start here</p>
        <h2 id="sh-start">Six courses to begin with.</h2>
        <ul className="fr-grid row g-4">{cards.map(c => <li key={c.id} className="col-12 col-md-6 col-lg-4"><a href={'/school/courses/' + c.id}><small className="cc-tag">{c.level}</small><b>{c.title}</b><span>{tidy(c.outcome)}</span><em>{c.months}</em></a></li>)}</ul>
        <p className="sh-sub"><a href="/school/courses">See all courses</a></p>
      </div></section>


      <section className="sh-sec sh-alt" aria-labelledby="sh-proj"><div className="container sh-wrap">
        <h2 id="sh-proj">What you could build.</h2>
        <ul className="sh-projects row g-4">{cards.filter(c => c.project).slice(0, 4).map(c => <li key={c.id} className="col-12 col-md-6"><a href={'/school/courses/' + c.id}><span className="tag-row"><small className="cc-tag">Project</small></span><b>{c.project}</b></a></li>)}</ul>
      </div></section>

      <section className="sh-sec" aria-labelledby="sh-trust"><div className="container sh-wrap"><div className="row g-4 align-items-center sh-visit">
        <div className="col-12 col-lg-6 order-2 order-lg-1">
          <h2 id="sh-trust">Visit us in Madurai.</h2>
          <p className="sh-sub">Backed by Tech Adivas Software Solutions Pvt Ltd. Written for 2026 by Tech Adivas engineers · expert review in progress.</p>
          <address>{OFFICE_ADDRESS.line1}<br />{OFFICE_ADDRESS.line2}<br />{OFFICE_ADDRESS.line3}<br /><a href={`tel:${CONTACT_PHONE}`}>{CONTACT_PHONE_LABEL}</a></address>
          <dl className="sh-hours" aria-label="Opening hours">{OPENING_HOURS.map(h => <div key={h.days}><dt>{h.days}</dt><dd>{h.label}</dd></div>)}<div><dt>Sunday</dt><dd>Closed</dd></div></dl>
          <QuickContact />
        </div>
      </div></div></section>

      <section className="sh-sec sh-alt" aria-labelledby="sh-faq"><div className="container sh-wrap">
        <h2 id="sh-faq">Questions.</h2>
        <div className="sh-faq">{faqs.map(f => <details key={f.q}><summary>{f.q}</summary><p>{f.a}{f.href && <> <a href={f.href}>{f.link}</a></>}</p></details>)}</div>
      </div></section>

      <section className="sh-sec sh-final" aria-labelledby="sh-final"><div className="container sh-wrap">
        <h2 id="sh-final">Talk to a counsellor.</h2>
        <p className="sh-sub">Fees, the next batch and where to start, confirmed by a person.</p>
        <div className="rh-cta">
          <WhatsAppCta kind="counselling" label="Chat with a Counsellor on WhatsApp" />
          <a className="sh-btn" href="/school/contact">Send an enquiry <ArrowRight size={16} aria-hidden="true" /></a>
        </div>
      </div></section>
    </main>
    <StickyWhatsApp />
    <EducationFooter />
  </>;
}
