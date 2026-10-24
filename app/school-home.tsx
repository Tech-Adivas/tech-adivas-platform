import {BookOpen, FlaskConical, BadgeCheck, MonitorCheck, ArrowRight, MapPin, Users, Brain, CodeXml, ChartColumn, Cloud, MessageCircle} from 'lucide-react';
import {EducationHeader, EducationFooter} from './education';
import {PathFinder} from './path-finder-client';
import {WhatsAppCta, StickyWhatsApp} from './whatsapp-cta';
import {TrackView} from './track';
import {Wreath, WreathFront} from './canvas-art';
import {SampleActivity} from './sample-activity';
import {finderCourses, startCards} from '@/lib/finder-data';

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
  {t: 'Practice first', d: 'Guided labs, a Checkpoint and a Portfolio Project in every course.', href: '/school/how-you-learn', cta: 'See how a week works'},
  {t: 'Written by engineers', d: 'Courses are written by Tech Adivas engineers; expert review is in progress.', href: '/school/sample', cta: 'Read a sample lesson'},
  {t: 'A person to ask', d: 'A counsellor in Anna Nagar confirms fee, batch and entry level with you.', href: '/school/contact', cta: 'Book a counsellor visit'},
];
/** Facts a visitor can verify on this site, shown as a strip under the hero. No figures, no claims about outcomes. */
const trust = [
  {i: MapPin, t: 'Classroom training', d: 'Anna Nagar, Madurai'},
  {i: FlaskConical, t: 'Practice in every course', d: 'Guided labs, a Checkpoint and a Portfolio Project'},
  {i: Users, t: 'A person to ask', d: 'A counsellor confirms fee, batch and entry level'},
  {i: MessageCircle, t: 'Online batches', d: 'Ask the counsellor what is available'},
];
/** Four learning tracks, each with the real course pages that belong to it. */
const tracks = [
  {i: Brain, t: 'AI & Generative AI', d: 'Prompting, retrieval, agents and AI applications that you test and secure.', ids: ['generative-ai', 'ai-machine-learning']},
  {i: CodeXml, t: 'Software & Full-Stack', d: 'Build, secure and deploy web applications from a Python or Java back end.', ids: ['python-full-stack-genai', 'java-full-stack-ai']},
  {i: ChartColumn, t: 'Data & Analytics', d: 'Analyse data with SQL, Excel, Power BI and Python, and defend your numbers.', ids: ['data-science', 'data-analytics-power-bi']},
  {i: Cloud, t: 'Cloud & DevOps', d: 'Containers, pipelines and deployments that you can show in a portfolio.', ids: ['cloud-devops']},
];

/** The home page: hero, the course guide, quick links, a sample activity, then short sections in the order a visitor decides. */
export async function SchoolHome() {
  const [cards, courses] = await Promise.all([startCards(), finderCourses()]);
  const byId = (id: string) => courses.find(c => c.id === id);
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
          <a className="sh-btn" href="/school/challenge">Take the Skill Challenge</a>
        </div>
        <p className="rh-trust"><strong>Engineering-Backed Learning in Madurai.</strong> An educational initiative backed by Tech Adivas Software Solutions Pvt Ltd.</p>
        <p className="rh-modes">Classroom training in Anna Nagar, Madurai. Ask about online batches.</p>
      </div>
      <div className="col-12 col-lg-5"><div className="cv-wreath"><Wreath /><span className="ce-float f1" aria-hidden="true"><b>&#10003;</b> Tests passing</span><span className="ce-float f2" aria-hidden="true"><b>&#9650;</b> Deployed</span><span className="ce-float f3" aria-hidden="true"><b>&#9679;</b> Reviewed by a trainer</span><aside className="rh-steps pr" aria-labelledby="sh-learn" data-ev="home-project-card">
        <p className="pr-bar"><span>PROJECT</span><span>Learner support app</span></p>
        <h2 id="sh-learn">Learn. Practise. Build. Prove.</h2>
        <p className="pr-status">Status: <b>Prove</b> pending</p>
        <ol className="sh-stages">{stages.map((s, i) => <li key={s.t} className={'sh-stage' + (i === 3 ? ' pending' : ' done')}><span className="pr-tick" aria-hidden="true">{i === 3 ? '' : '\u2713'}</span><div><h3>{s.t}</h3><p>{s.d}</p></div><span className="sr-only">{i === 3 ? 'Pending' : 'Done'}</span></li>)}</ol>
      </aside><WreathFront /></div></div>
      </div></div></section>

      <section className="ce-trust" aria-label="At a glance"><div className="container"><ul className="ce-trust-row">{trust.map(x => <li key={x.t}><span className="ce-ic" aria-hidden="true"><x.i size={20} /></span><div><strong>{x.t}</strong><span>{x.d}</span></div></li>)}</ul></div></section>

      <section id="find" className="sh-sec ce-sec ce-white cv-find" aria-labelledby="sh-find"><div className="container sh-wrap">
        <p className="sh-eyebrow">Find my course</p>
        <h2 id="sh-find">Start with what you want to build.</h2>
        <PathFinder courses={courses} name="home" variant="chat" />
      </div></section>

      <section className="sh-sec ce-sec ce-page ce-tracks" aria-labelledby="sh-tracks"><div className="container sh-wrap">
        <p className="sh-eyebrow">Learning routes</p>
        <h2 id="sh-tracks">Pick a route. Every stop is a skill you can show.</h2>
        <ol className="ce-route">{tracks.map((t, i) => <li key={t.t} className="ce-stop" data-k={i}>
          <span className="ce-node" aria-hidden="true">{i + 1}</span>
          <div className="ce-stop-card"><span className="ce-ic" aria-hidden="true"><t.i size={22} /></span>
            <h3>{t.t}</h3><p>{t.d}</p>
            <ul className="ce-track-links">{t.ids.filter(id => byId(id)).map(id => <li key={id}><a href={'/school/courses/' + id}>{short(byId(id)!.title.split(' - ')[0])}<ArrowRight size={15} aria-hidden="true" /></a></li>)}</ul>
          </div>
        </li>)}</ol>
      </div></section>

      <section className="sh-sec ce-sec ce-tint cv-try" aria-labelledby="sh-try"><div className="container sh-wrap">
        <h2 id="sh-try">Try a little. Discover a lot.</h2>
        <SampleActivity picks={picks} />
      </div></section>

      <section className="sh-sec ce-sec ce-dark" aria-labelledby="sh-why"><div className="container sh-wrap">
        <p className="sh-eyebrow">The ADIVAS way</p>
        <h2 id="sh-why">Three promises you can check for yourself.</h2>
        <ol className="ce-ledger">{different.map((x, i) => <li key={x.t}><span className="ce-num" aria-hidden="true">{'0' + (i + 1)}</span><div><h3>{x.t}</h3><p>{x.d}</p><a href={x.href}>{x.cta}<ArrowRight size={15} aria-hidden="true" /></a></div></li>)}</ol>
      </div></section>

      <section className="sh-sec ce-sec ce-white" aria-labelledby="sh-proj"><div className="container sh-wrap">
        <p className="sh-eyebrow">Portfolio wall</p>
        <h2 id="sh-proj">What you could build.</h2>
        <ul className="ce-wall">{cards.filter(c => c.project).slice(0, 4).map((c, i) => <li key={c.id}><a href={'/school/courses/' + c.id} data-k={i}><span className="ce-win" aria-hidden="true"><i /><i /><i /><em>{c.id}/</em></span><b>{c.project}</b><small>Portfolio Project <ArrowRight size={14} aria-hidden="true" /></small></a></li>)}</ul>
        <p className="ce-more"><a href="/school/placements">See career and placement support <ArrowRight size={15} aria-hidden="true" /></a></p>
      </div></section>

      <section className="ce-cta" aria-labelledby="sh-cta"><div className="container ce-cta-in">
        <div><h2 id="sh-cta">Not sure which course fits you?</h2><p>A counsellor in Anna Nagar confirms the fee, the next batch and the entry level with you. No phone number is needed to explore.</p></div>
        <div className="ce-cta-btns"><WhatsAppCta kind="counselling" label="Talk to a counsellor" /><a className="sh-btn" href="/school/contact">Visit the Anna Nagar campus</a></div>
      </div></section>
    </main>
    <StickyWhatsApp />
    <EducationFooter />
  </>;
}
