import {HeroBackdrop} from './hero-backdrop';
import {HeroProblems} from './hero-problems';
import {Monitor, Building2, BookOpen, FlaskConical, BadgeCheck, MonitorCheck, ArrowRight, Brain, CodeXml, ChartColumn, Cloud} from 'lucide-react';
import {EducationHeader, EducationFooter} from './education';
import {PathFinderUi} from './path-finder-ui';
import {WhatsAppCta} from './whatsapp-cta';
import {TrackView} from './track';
import {PathwaySelector} from './next-hero';
import {pathwayRecs} from '@/lib/pathway-recs';
import {ProgrammeSpotlight} from './programme-spotlight';
import {HeroCarousel} from './hero-carousel';
import {CourseSlide} from './course-slide';
import {levelLabel, durationLabel} from '@/lib/taxonomy';
import {SampleActivity} from './sample-activity';
import {finderCourses, startCards} from '@/lib/finder-data';
import {listedProgrammes} from '@/lib/programmes';
import {liveProgrammes} from '@/lib/programmes-live';
import './styles/ui.css';
import './styles/home-premium.css';

/** An outcome line ended at a complete phrase: drops a trailing ellipsis and any dangling joining word, then closes with a full stop. */
const tidy = (s: string) => { let t = s.replace(/…$/, '').trim(); if (t.length > 84) { const head = t.slice(0, 96), comma = head.lastIndexOf(','); t = comma >= 40 ? head.slice(0, comma) : t.slice(0, 84).replace(/\s+\S*$/, ''); } for (let i = 0; i < 4; i++) t = t.replace(/[\s,;:]+(and|or|with|to|for|of|a|an|the|in|on|using|by|from)$/i, '').replace(/[,;:\s]+$/, ''); return /[.!?]$/.test(t) ? t : t + '.'; };

/** The four stages every course follows, one line each, matched to Learn, Practise, Build, Prove. */
const stages = [
  {i: BookOpen, t: 'Learn', s: 'Lessons', d: 'Understand the idea.'},
  {i: FlaskConical, t: 'Practise', s: 'Guided labs', d: 'Apply it in guided labs.'},
  {i: MonitorCheck, t: 'Build', s: 'Portfolio Project', d: 'Build work you can show.'},
  {i: BadgeCheck, t: 'Prove', s: 'Checkpoint', d: 'Check what you know.'},
];
/** Three true differences, each one visible on the course pages. */
const different = [
  {t: 'Practice first', d: 'Labs, a Checkpoint and a Portfolio Project, every course.', href: '/school/how-you-learn', cta: 'How a week works'},
  {t: 'Written by engineers', d: 'Written by Tech Adivas engineers; expert review in progress.', href: '/school/sample', cta: 'Sample lesson'},
  {t: 'A person to ask', d: 'A counsellor confirms fee, batch and entry level.', href: '/school/contact', cta: 'Book a visit'},
];
/** Four learning tracks, each with the real course pages that belong to it. */
const tracks = [
  {i: Brain, t: 'AI & Generative AI', d: 'Build, test and secure AI.', ids: ['generative-ai', 'ai-machine-learning']},
  {i: CodeXml, t: 'Software & Full-Stack', d: 'Ship full web applications.', ids: ['python-full-stack-genai', 'java-full-stack-ai']},
  {i: ChartColumn, t: 'Data & Analytics', d: 'Turn data into decisions.', ids: ['data-science', 'data-analytics-power-bi']},
  {i: Cloud, t: 'Cloud & DevOps', d: 'Deploy and run reliably.', ids: ['cloud-devops']},
];

/** The home page: hero, the course guide, quick links, a sample activity, then short sections in the order a visitor decides. */
export async function SchoolHome() {
  const flagship = (await liveProgrammes())[0];
  const stats = flagship ? [
    {n: flagship.duration.replace(' weeks', ''), l: 'Weeks', d: 'Eight modules, one product'},
    {n: String(flagship.weeks.length * 3), l: 'Live sessions', d: 'Two hours each, three a week'},
    {n: (flagship.hours.match(/(\d+) h/) ?? [])[1] ?? '', l: 'Learning hours', d: 'Live plus independent practice'},
    {n: (flagship.cap.match(/^\d+/) ?? [])[0] ?? '', l: 'Per cohort', d: 'Teams of four, Anna Nagar'},
  ] : [];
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
      <header className="ui-phero ui-phero--split"><HeroBackdrop /><div className="ui-phero__in">
        <div className="ui-hero__copy">
          <p className="ui-eyebrow">ADIVAS School of Future Technologies</p>
          <h1 id="sh-h1">Build AI systems that work. <span className="ui-grad">Then defend them.</span></h1>
          <p className="ui-lede">Hands-on programmes in applied AI and engineering. Solve real problems, build systems that run, explain your decisions.</p>
          <div className="ui-actions"><a className="ui-btn" href="/school/diagnostic">Take the diagnostic</a><WhatsAppCta kind="hero" label="Get Fees &amp; Batch Details" className="ui-btn ui-btn--wa" /></div>
          <p className="ui-hero__meta"><a href="#pathways">Explore the four pathways</a></p>
          <HeroProblems />
        </div>
        <div className="ui-heroart">
        <HeroCarousel labels={['Forward Deployed AI Engineering', 'Agentic Software Engineering programme', 'Applied Generative AI with Python']}>
            <CourseSlide id="forward-deployed-ai-engineering" tag="New course" chip="Syllabus in review" blurb="Scope, build, test, secure and hand over an AI service for a client." modules={['Field foundations', 'Model services', 'Grounded answers', 'Agents and tools', 'Trust and evaluation', 'Ship and hand over']} />
            <ProgrammeSpotlight />
            <CourseSlide id="generative-ai" tag="Popular course" blurb="Build and test a grounded Python AI assistant with human approval." modules={['Models and prompting', 'Reliable APIs', 'Grounded retrieval', 'Evaluation', 'Agents and approval', 'Safety and privacy', 'Capstone assistant']} />
          </HeroCarousel>
        </div>
        <dl className="ui-fact" aria-label="The flagship programme at a glance">{stats.map(x => <div key={x.l}><dt>{x.l}</dt><dd>{x.n}</dd><dd className="ui-fact__d">{x.d}</dd></div>)}</dl>
      </div></header>

      <section className="ui-modes" aria-label="How you can learn"><ul>
        <li><span className="ui-modes__ico" aria-hidden="true"><Monitor size={22} /></span><div><b>Live online training</b><span>Trainer-led live sessions you join from anywhere.</span></div></li>
        <li><span className="ui-modes__ico" aria-hidden="true"><Building2 size={22} /></span><div><b>Classroom training</b><span>Learn in person at our centre in Anna Nagar, Madurai.</span></div></li>
        <li className="ui-modes__ask"><a href="/school/contact">Ask which batch suits you <ArrowRight size={16} aria-hidden="true" /></a></li>
      </ul></section>

      <div className="ui-ticker" aria-label="Courses and programmes"><div className="ui-ticker__track">{[...tickerItems, ...tickerItems].map((t, i) => <a key={i} href={t.href} tabIndex={i >= tickerItems.length ? -1 : undefined} aria-hidden={i >= tickerItems.length ? true : undefined}>{t.label}</a>)}</div></div>

      <section className="ui-loopzone" aria-labelledby="sh-loop"><div className="ui-loopzone__in">
        <p className="ui-eyebrow">How you learn</p>
        <h2 id="sh-loop">Learn it. Build it. <span className="ui-grad">Defend it.</span></h2>
        <ol className="ui-cards ui-loop">{stages.map((x, i) => <li key={x.t}><span className="ui-loop__n" aria-hidden="true">{'0' + (i + 1)}</span><span className="ui-loop__ico" aria-hidden="true"><x.i size={22} /></span><b>{x.t}</b><span>{x.d}</span><em className="ui-loop__tag">{x.s}</em></li>)}</ol>
      </div></section>

      <div className="ui-wrap">
        <section id="pathways" className="ui-sec" aria-label="Choose a pathway"><PathwaySelector recs={pathwayRecs()} /></section>

        <section id="find" className="ui-sec" aria-labelledby="sh-find">
          <p className="ui-eyebrow">Find my course</p>
          <h2 id="sh-find">What do you want to build?</h2>
          <PathFinderUi courses={courses} name="home" />
        </section>

        <section className="ui-sec" aria-labelledby="sh-tracks">
          <p className="ui-eyebrow">Learning routes</p>
          <h2 id="sh-tracks">Pick a route.</h2>
          <ul className="ui-routes">{tracks.map(t => <li key={t.t}>
            <header><span className="ui-ico" aria-hidden="true"><t.i size={22} /></span><div><h3>{t.t}</h3><p>{t.d}</p></div></header>
            <ul>{t.ids.filter(id => byId(id)).map(id => { const c = byId(id)!; const lv = ['beginner', 'intermediate', 'advanced'].indexOf(String(c.level)) + 1 || 1; return <li key={id}><a href={'/school/courses/' + id}>
              <span><b>{short(c.title.split(' - ')[0])}</b><small><i className="ui-dots" role="img" aria-label={levelLabel(c.level)}>{[1, 2, 3].map(n => <em key={n} className={n <= lv ? 'on' : ''} />)}</i>{durationLabel(c.weeks)}</small></span>
              <ArrowRight size={18} aria-hidden="true" /></a></li>; })}</ul>
          </li>)}</ul>
        </section>

        <section className="ui-sec" aria-labelledby="sh-try">
          <p className="ui-eyebrow">Try it</p>
          <h2 id="sh-try">Try a little.</h2>
          <SampleActivity picks={picks} />
        </section>

        <section className="ui-sec ui-sec--navy" aria-labelledby="sh-why">
          <p className="ui-eyebrow">The ADIVAS way</p>
          <h2 id="sh-why">Three promises you can check.</h2>
          <ol className="ui-cards ui-cards--3">{different.map((x, i) => <li key={x.t}><span className="ui-bignum ui-grad" aria-hidden="true">{'0' + (i + 1)}</span><b>{x.t}</b><span>{x.d}</span><a className="ui-more" href={x.href}>{x.cta} <ArrowRight size={15} aria-hidden="true" /></a></li>)}</ol>
        </section>

        <section className="ui-sec" aria-labelledby="sh-proj">
          <p className="ui-eyebrow">Portfolio wall</p>
          <h2 id="sh-proj">What you could build.</h2>
          <ul className="ui-cards ui-cards--3">{cards.filter(c => c.project).slice(0, 3).map(c => <li key={c.id}><a className="ui-card-link" href={'/school/courses/' + c.id}><span className="ui-win" aria-hidden="true"><i /><i /><i /><em>{c.id}/</em></span><b>{c.project}</b><span className="ui-go" aria-hidden="true"><ArrowRight size={18} /></span></a></li>)}</ul>
        </section>

      </div>

      <section className="ui-final" aria-labelledby="sh-final"><div className="ui-final__in">
        <p className="ui-final__tag">Your future, made by you</p>
        <h2 id="sh-final">Ready to build something real?</h2>
        <p>Start with the diagnostic. It takes a few minutes and shows where you stand.</p>
        <div className="ui-actions"><a className="ui-btn ui-btn--light" href="/school/diagnostic">Take the diagnostic</a><a className="ui-btn ui-btn--glass" href="/school/contact">Talk to a counsellor</a></div>
      </div></section>
    </main>
    <EducationFooter />
  </>;
}
