import {BookOpen, FlaskConical, BadgeCheck, MonitorCheck, ArrowRight, ArrowUpRight} from 'lucide-react';
import {EducationHeader, EducationFooter} from './education';
import {QuickContact} from './quick-contact';
import {PathFinder} from './path-finder-client';
import {WhatsAppCta, StickyWhatsApp} from './whatsapp-cta';
import {TrackView} from './track';
import {Wreath, Bars} from './canvas-art';
import {SampleActivity} from './sample-activity';
import {finderCourses, startCards} from '@/lib/finder-data';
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
/** The four courses people most often already know about, each a real course page. */
const QUICK = ['python-full-stack-genai', 'generative-ai', 'data-science', 'cloud-devops'] as const;
const faqs = [
  {q: 'What does a course cost?', a: 'The fee is on each course page. Otherwise ask a counsellor.'},
  {q: 'Which course should I start with?', a: 'Use the guide above, or ask a counsellor on WhatsApp.', href: '/school/path', link: 'Find my course'},
];

/** The home page: hero, the course guide, quick links, a sample activity, then short sections in the order a visitor decides. */
export async function SchoolHome() {
  const [cards, courses] = await Promise.all([startCards(), finderCourses()]);
  const byId = (id: string) => courses.find(c => c.id === id);
  const quick = QUICK.map(byId).filter((c): c is NonNullable<ReturnType<typeof byId>> => !!c);
  const short = (t: string) => t.split(' - ')[0].replace(/ with GenAI$/i, ' + GenAI');
  const pick = (id: string) => byId(id)?.title.split(' - ')[0] ?? 'View course';
  const picks = [
    {id: 'sheet', icon: 'sheet' as const, label: 'Total sales for each month', skill: 'Spreadsheets', why: 'Formulas and tables add up sales by month. Checking them carefully is the habit of data work.', course: pick('ai-business-data-analysis'), href: '/school/courses/ai-business-data-analysis'},
    {id: 'chart', icon: 'chart' as const, label: 'Which product sells best', skill: 'Data visualisation', why: 'A chart or dashboard shows the best seller at a glance. This is what Power BI is for.', course: pick('data-analytics-power-bi'), href: '/school/courses/data-analytics-power-bi'},
    {id: 'ai', icon: 'ai' as const, label: 'What next month could look like', skill: 'AI tools', why: 'An AI tool can suggest a forecast from past months. You still check it before you trust it.', course: pick('generative-ai'), href: '/school/courses/generative-ai'},
  ];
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
      <div className="col-12 col-lg-5"><div className="cv-wreath"><Wreath /><aside className="rh-steps pr" aria-labelledby="sh-learn" data-ev="home-project-card">
        <p className="pr-bar"><span>PROJECT</span><span>Learner support app</span></p>
        <h2 id="sh-learn">Learn. Practise. Build. Prove.</h2>
        <p className="pr-status">Status: <b>Prove</b> pending</p>
        <ol className="sh-stages">{stages.map((s, i) => <li key={s.t} className={'sh-stage' + (i === 3 ? ' pending' : ' done')}><span className="pr-tick" aria-hidden="true">{i === 3 ? '' : '\u2713'}</span><div><h3>{s.t}</h3><p>{s.d}</p></div><span className="sr-only">{i === 3 ? 'Pending' : 'Done'}</span></li>)}</ol>
      </aside></div></div>
      </div></div></section>

      <section id="find" className="sh-sec cv-find" aria-labelledby="sh-find"><div className="container sh-wrap">
        <p className="sh-eyebrow">Find my course</p>
        <h2 id="sh-find">Start with what you want to build.</h2>
        <PathFinder courses={courses} name="home" variant="chat" />
        <nav className="cv-quick" aria-label="Already know your course?"><p className="cv-quick-k">Already know your course?</p>
          <ul>{quick.map(c => <li key={c.id}><a href={'/school/courses/' + c.id}>{short(c.title)}</a></li>)}<li><a className="cv-all" href="/school/courses">View all courses <ArrowRight size={15} aria-hidden="true" /></a></li></ul>
        </nav>
      </div></section>

      <section className="sh-sec cv-try" aria-labelledby="sh-try"><div className="container sh-wrap">
        <h2 id="sh-try">Try a little. Discover a lot.</h2>
        <SampleActivity picks={picks} />
      </div></section>

      <section className="cv-band" aria-labelledby="sh-next"><div className="container cv-band-in">
        <h2 id="sh-next">Your next step, in your hands.</h2><a className="sh-btn cv-navy" href="/school/courses">View suggested courses <ArrowUpRight size={16} aria-hidden="true" /></a>
        <Bars />
      </div></section>

      <section className="sh-sec" aria-labelledby="sh-why"><div className="container sh-wrap">
        <h2 id="sh-why">Why ADIVAS is different.</h2>
        <ul className="sh-why3 row g-4">{different.map((x, i) => <li key={x.t} className={"col-12 col-md-6 col-lg-4" + (i === 1 ? " is-ink" : "")}><div className="gz-tile" data-k={i}><h3>{x.t}</h3><p>{x.d}</p></div></li>)}</ul>
      </div></section>

      <section className="sh-sec" aria-labelledby="sh-proj"><div className="container sh-wrap">
        <h2 id="sh-proj">What you could build.</h2>
        <ul className="sh-projects row g-4">{cards.filter(c => c.project).slice(0, 4).map((c, i) => <li key={c.id} className="col-12 col-md-6"><a href={'/school/courses/' + c.id} data-k={i}><span className="tag-row"><small className="cc-tag">Project</small></span><b>{c.project}</b></a></li>)}</ul>
      </div></section>

      <section className="sh-sec sh-alt" aria-labelledby="sh-trust"><div className="container sh-wrap"><div className="row g-4 align-items-center sh-visit">
        <div className="col-12 col-lg-6 order-2 order-lg-1">
          <h2 id="sh-trust">Visit us in Madurai.</h2>
          <p className="sh-sub">Backed by Tech Adivas Software Solutions Pvt Ltd. Written by Tech Adivas engineers · expert review in progress.</p>
          <address>{OFFICE_ADDRESS.line1}<br />{OFFICE_ADDRESS.line2}<br />{OFFICE_ADDRESS.line3}<br /><a href={`tel:${CONTACT_PHONE}`}>{CONTACT_PHONE_LABEL}</a></address>
          <dl className="sh-hours" aria-label="Opening hours">{OPENING_HOURS.map(h => <div key={h.days}><dt>{h.days}</dt><dd>{h.label}</dd></div>)}<div><dt>Sunday</dt><dd>Closed</dd></div></dl>
          <QuickContact />
        </div>
      </div></div></section>

      <section className="sh-sec" aria-labelledby="sh-faq"><div className="container sh-wrap">
        <h2 id="sh-faq">Questions.</h2>
        <div className="sh-faq">{faqs.map(f => <details key={f.q}><summary>{f.q}</summary><p>{f.a}{f.href && <> <a href={f.href}>{f.link}</a></>}</p></details>)}</div>
      </div></section>

      <section className="sh-sec sh-final cv-cta" aria-labelledby="sh-final"><div className="container sh-wrap">
        <h2 id="sh-final">Like this direction? Let&rsquo;s make a learning plan.</h2>
        <div className="rh-cta">
          <WhatsAppCta kind="counselling" className="sh-btn cv-navy" label="Chat with a Counsellor on WhatsApp" />
          <a className="sh-btn cv-white" href="/school/contact">Request a callback <ArrowRight size={16} aria-hidden="true" /></a>
        </div>
      </div></section>
    </main>
    <StickyWhatsApp />
    <EducationFooter />
  </>;
}
