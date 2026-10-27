import {BookOpen, FlaskConical, BadgeCheck, MonitorCheck, ArrowRight, Users, Brain, CodeXml, ChartColumn, Cloud} from 'lucide-react';
import {EducationHeader, EducationFooter} from './education';
import {PathFinderUi} from './path-finder-ui';
import {WhatsAppCta, StickyWhatsApp} from './whatsapp-cta';
import {TrackView} from './track';
import {CodeAutopsy, PathwaySelector} from './next-hero';
import {SampleActivity} from './sample-activity';
import {finderCourses, startCards} from '@/lib/finder-data';
import {listedProgrammes} from '@/lib/programmes';
import './styles/ui.css';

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
  {t: 'Practice first', d: 'Labs, a Checkpoint and a Portfolio Project, every course.', href: '/school/how-you-learn', cta: 'How a week works'},
  {t: 'Written by engineers', d: 'Written by Tech Adivas engineers; expert review in progress.', href: '/school/sample', cta: 'Sample lesson'},
  {t: 'A person to ask', d: 'A counsellor confirms fee, batch and entry level.', href: '/school/contact', cta: 'Book a visit'},
];
/** Facts a visitor can verify on this site, shown as a strip under the hero. No figures, no claims about outcomes. */
const trust = [
  {i: FlaskConical, t: 'Practice first', d: 'Labs, Checkpoint, Portfolio Project'},
  {i: Users, t: 'A person to ask', d: 'Fee, batch and entry level'},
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
    {id: 'sheet', icon: 'sheet' as const, label: 'Total sales for each month', skill: 'Spreadsheets', why: 'Formulas add up sales by month. Checking them is the habit of data work.', course: pick('ai-business-data-analysis'), href: '/school/courses/ai-business-data-analysis'},
    {id: 'chart', icon: 'chart' as const, label: 'Which product sells best', skill: 'Data visualisation', why: 'A chart shows the best seller at a glance. This is Power BI.', course: pick('data-analytics-power-bi'), href: '/school/courses/data-analytics-power-bi'},
    {id: 'ai', icon: 'ai' as const, label: 'What next month could look like', skill: 'AI tools', why: 'An AI tool can suggest a forecast. You still check it before you trust it.', course: pick('generative-ai'), href: '/school/courses/generative-ai'},
  ];
  const tickerItems = [...courses.slice(0, 12).map(c => ({label: short(c.title.split(' - ')[0]), href: '/school/courses/' + c.id})), ...listedProgrammes.slice(0, 6).map(p => ({label: p.title.split(':')[0], href: '/school/programmes/' + p.slug}))];
  return <>
    <EducationHeader />
    <TrackView name="home_view" />
    <main id="main" className="ui ui-home">
      <header className="ui-phero ui-phero--split"><div className="ui-phero__in">
        <div className="ui-hero__copy">
          <p className="ui-eyebrow">ADIVAS School of Future Technologies</p>
          <h1 id="sh-h1">Build AI systems that work. <span className="ui-grad">Then defend them.</span></h1>
          <p className="ui-lede">Hands-on programmes in applied AI and engineering. Solve real problems, build systems that run, explain your decisions.</p>
          <div className="ui-actions"><a className="ui-btn" href="/school/diagnostic">Take the diagnostic</a><a className="ui-btn ui-btn--ghost" href="#pathways">Explore the four pathways</a></div>
          <ul className="ui-hero__chips" aria-label="How we work"><li>Small cohorts</li><li>Admission by diagnostic</li></ul>
          <div className="ui-actions ui-actions--tight"><WhatsAppCta kind="hero" label="Get Fees &amp; Batch Details" className="ui-btn ui-btn--wa" /></div>
          <p className="ui-hero__meta">Classroom training in Anna Nagar, Madurai. Ask about online batches.</p>
        </div>
        <CodeAutopsy />
        <ul className="ui-tiles ui-tiles--wide" aria-label="At a glance">{trust.map(x => <li key={x.t}><span aria-hidden="true"><x.i size={20} /></span><b>{x.t}</b><small>{x.d}</small></li>)}</ul>
      </div></header>

      <div className="ui-ticker" aria-label="Courses and programmes"><div className="ui-ticker__track">{[...tickerItems, ...tickerItems].map((t, i) => <a key={i} href={t.href} tabIndex={i >= tickerItems.length ? -1 : undefined} aria-hidden={i >= tickerItems.length ? true : undefined}>{t.label}</a>)}</div></div>

      <div className="ui-wrap">
        <section id="pathways" className="ui-sec" aria-label="Choose a pathway"><PathwaySelector /></section>

        <section id="find" className="ui-sec" aria-labelledby="sh-find">
          <p className="ui-eyebrow">Find my course</p>
          <h2 id="sh-find">What do you want to build?</h2>
          <PathFinderUi courses={courses} name="home" />
        </section>

        <section className="ui-sec" aria-labelledby="sh-tracks">
          <p className="ui-eyebrow">Learning routes</p>
          <h2 id="sh-tracks">Pick a route.</h2>
          <ol className="ui-cards ui-cards--4">{tracks.map((t, i) => <li key={t.t}>
            <span className="ui-ico" aria-hidden="true"><t.i size={22} /></span><small className="ui-num">Route {i + 1}</small><b>{t.t}</b>
            <ul className="ui-links">{t.ids.filter(id => byId(id)).map(id => <li key={id}><a href={'/school/courses/' + id}>{short(byId(id)!.title.split(' - ')[0])}<ArrowRight size={15} aria-hidden="true" /></a></li>)}</ul>
          </li>)}</ol>
        </section>

        <section className="ui-sec" aria-labelledby="sh-try">
          <p className="ui-eyebrow">Try it</p>
          <h2 id="sh-try">Try a little.</h2>
          <SampleActivity picks={picks} />
        </section>

        <section className="ui-sec" aria-labelledby="sh-why">
          <p className="ui-eyebrow">The ADIVAS way</p>
          <h2 id="sh-why">Three promises you can check.</h2>
          <ol className="ui-cards ui-cards--3">{different.map((x, i) => <li key={x.t}><span className="ui-bignum ui-grad" aria-hidden="true">{'0' + (i + 1)}</span><b>{x.t}</b><span>{x.d}</span><a className="ui-more" href={x.href}>{x.cta} <ArrowRight size={15} aria-hidden="true" /></a></li>)}</ol>
        </section>

        <section className="ui-sec" aria-labelledby="sh-proj">
          <p className="ui-eyebrow">Portfolio wall</p>
          <h2 id="sh-proj">What you could build.</h2>
          <ul className="ui-cards ui-cards--3">{cards.filter(c => c.project).slice(0, 3).map(c => <li key={c.id}><a className="ui-card-link" href={'/school/courses/' + c.id}><span className="ui-win" aria-hidden="true"><i /><i /><i /><em>{c.id}/</em></span><b>{c.project}</b><small>Portfolio Project <ArrowRight size={14} aria-hidden="true" /></small></a></li>)}</ul>
        </section>

        <section className="ui-cta" aria-labelledby="sh-cta"><p><span id="sh-cta" className="ui-cta__h">Not sure which course fits you?</span><span>A counsellor confirms the fee, next batch and entry level.</span></p>
          <div className="ui-actions"><WhatsAppCta kind="counselling" label="Talk to a counsellor" className="ui-btn ui-btn--wa" /><a className="ui-btn ui-btn--light" href="/school/contact">Visit the campus</a></div></section>
      </div>
    </main>
    <StickyWhatsApp />
    <EducationFooter />
  </>;
}
