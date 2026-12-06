import {notFound} from 'next/navigation';
import {EducationHeader, EducationFooter} from '@/app/education';
import {pageMeta} from '@/lib/seo';
import {listedProgrammes, hoursLabel, capLabel, overlaps} from '@/lib/programmes';
import {liveProgrammeBySlug} from '@/lib/programmes-live';
import {publicCourseById} from '@/lib/taxonomy';
import {syllabi} from '@/lib/programme-syllabus';
import {SectionNav} from '@/app/section-nav';
import {BrochureButton} from '@/app/brochure-request';
import {brochureAvailable} from '@/lib/brochure-store';
import {database} from '@tech-adivas-tass/platform-kit/lib/platform';
import '@/app/styles/ui.css';
import '@/app/styles/course-premium.css';

export const dynamicParams = false;
export const generateStaticParams = () => listedProgrammes.map(p => ({code: p.slug}));
export async function generateMetadata({params}: {params: Promise<{code: string}>}) {
  const p = await liveProgrammeBySlug((await params).code);
  return pageMeta({title: (p?.title ?? 'Programme') + '', description: p ? `${p.title}: a planned ${p.duration} ADIVAS programme with a week-by-week plan, the tools you use and a capstone you present and defend.`.slice(0, 160) : 'A planned ADIVAS programme.', path: '/school/programmes/' + (p?.slug ?? ''), noindex: true});
}

const status = (draft?: boolean, has?: boolean) => has ? (draft ? 'Draft syllabus' : 'Syllabus reviewed') : 'Outline';

export default async function Page({params}: {params: Promise<{code: string}>}) {
  const p = await liveProgrammeBySlug((await params).code);
  if (!p) notFound();
  /** The week-by-week plan and the session pages are for enrolled learners; visitors ask for the brochure instead. */
  const locked = true, brochure = await (async () => { try { return await brochureAvailable(database() as any, p.code, p.slug); } catch { return false; } })();
  const sy = syllabi[p.code], overlap = overlaps[p.code], live = overlap ? publicCourseById(overlap.courseId) : undefined;
  const tabs: [string, string][] = [['overview', 'Overview'], ...(locked ? [] : [['weeks', 'Week by week'] as [string, string]]), ...(sy && !locked ? [['sessions', 'Sessions'] as [string, string]] : []), ...(sy && !sy.draft ? [['assessment', 'Assessment'] as [string, string]] : []), ...(p.assessment ? [['assess', 'Assessment'] as [string, string]] : []), ['tools', 'Tools'], ...(p.included ? [['included', 'What is included'] as [string, string]] : []), ...(p.capstone ? [['capstone', 'Capstone'] as [string, string]] : [])];
  return <><EducationHeader />
    <main id="main" className="ui"><header className="ui-phero ui-phero--split ui-phero--course"><div className="ui-phero__in"><div>
      <ol className="ui-crumbs" aria-label="Breadcrumb"><li><a href="/school/learning-paths">Learning Paths</a></li><li><a href="/school/programmes">Programmes</a></li><li aria-current="page">{p.title}</li></ol>
      <p className="ui-eyebrow">{p.tierName}</p>
      <h1>{p.title}</h1>
      {p.tagline && <p className="ui-ptag">{p.tagline}</p>}
      {p.lede && <p className="ui-lede">{p.lede}</p>}
      {sy && <p className="ui-lede">{sy.intro}</p>}
    </div>
      {p.modules && <aside className="ui-hero-mods" aria-label="The eight modules"><p className="ui-hero-mods__h">Eight modules, one product</p><ol>{p.modules.map((m, i) => <li key={m}><b>{String(i + 1).padStart(2, '0')}</b>{m}</li>)}</ol></aside>}
    </div></header>
    <section className="ui-statband" aria-label="Programme facts"><ul>
      <li><small>Duration</small><b>{p.duration}</b></li>
      <li><small>Learning hours</small><b>{(p.hours.match(/(\d+) h/) ?? [])[1] ?? ''} hours</b><em>Live plus independent practice</em></li>
      <li><small>Cohort</small><b>{p.cap ? capLabel(p.cap).replace('Up to ', '') : 'Small cohort'}</b></li>
      <li><small>Format</small><b>Live online or classroom</b><em>Anna Nagar, Madurai</em></li>
    </ul></section><div className="ui-wrap">
      <div className="ui-grid"><div>
        
        {!sy && !p.assessment && <p className="ui-note" role="note"><b>Outline.</b> This week plan comes from a planning draft that the lead trainer has not yet reviewed. Topics, tools and timings may change before the programme opens, and how you are assessed will be published once it is confirmed.</p>}
        {sy?.draft && <p className="ui-note" role="note"><b>Draft syllabus.</b> This plan is a first draft and has not yet been reviewed by the lead trainer. Sessions, tools and timings may change before the programme opens, and how you are assessed will be published once it is confirmed.</p>}
        <SectionNav items={tabs} />

        <section id="overview" className="ui-sec" aria-labelledby="h-overview"><h2 id="h-overview">Overview</h2>
          {sy ? <div className="ui-two"><div><h3>What you can do at the end</h3><ul>{sy.outcomes.map(o => <li key={o}>{o}</li>)}</ul></div>
            <div><h3>How a week works</h3><ul>{sy.rhythm.map(([a, b]) => <li key={a}><b>{a}:</b> {b}</li>)}</ul><h3>Ground rules</h3><ul>{sy.rules.map(r => <li key={r}>{r}</li>)}</ul></div></div>
            : <>{p.intro && <p>{p.intro}</p>}{p.outcomes && <><h3>What you can do at the end</h3><ul>{p.outcomes.map(o => <li key={o}>{o}</li>)}</ul></>}{!p.intro && <p>{p.audience}</p>}</>}
          {overlap && live && <p className="ui-note"><b>How this differs from our current course.</b> {overlap.difference} Our current course in this area: <a href={'/school/courses/' + live.id}>{live.title.split(' - ')[0]}</a>. A counsellor will help you choose between them.</p>}
        </section>

        {!locked && <section id="weeks" className="ui-sec" aria-labelledby="h-weeks"><h2 id="h-weeks">Week by week</h2>
          {sy ? <table className="ui-table"><thead><tr><th>Week</th><th>Focus</th><th>Skills</th><th>Sessions</th></tr></thead><tbody>{sy.cases.map(c => <tr key={c.week}><td>Week {c.week}</td><td>{c.case}</td><td>{c.skills}</td><td>{c.sessions}</td></tr>)}</tbody></table>
            : <table className="ui-table"><thead><tr><th>Week</th><th>You learn</th><th>You do</th><th>You deliver</th></tr></thead><tbody>{p.weeks.map(w => <tr key={w.week}><td>Week {w.week}<br /><small>{w.module}</small></td><td>{w.concepts}</td><td>{w.lab}</td><td>{w.deliverable}</td></tr>)}</tbody></table>}
        </section>}
        {!locked && !sy && p.weeks.some(w => w.sessions?.length) && <section id="sessions-detail" className="ui-sec" aria-labelledby="h-sessions-detail"><h2 id="h-sessions-detail">Session by session</h2>
          {p.weeks.filter(w => w.sessions?.length).map(w => <details key={w.week} className="ui-acc"><summary>Week {w.week} · {w.module}</summary>
            <table className="ui-table"><thead><tr><th>Session</th><th>Learning target</th><th>Guided practical</th><th>Evidence</th></tr></thead><tbody>{w.sessions!.map(x => <tr key={x.n}><td>{x.n} · {x.type}<br /><small>{x.topic}</small></td><td>{x.target}</td><td>{x.practical}</td><td>{x.evidence}</td></tr>)}</tbody></table></details>)}
        </section>}

        {sy && !locked && <section id="sessions" className="ui-sec" aria-labelledby="h-sessions"><h2 id="h-sessions">Session by session</h2>
          <p>{sy.sessions.length} sessions. Open a session to see its objectives, its minute-by-minute flow and what you hand in.{p.code === 'FOUND-PSDA' ? ' The 18 class sessions make 36 hours; the other 12 of the 48 hours are 2 hours of self-investigation each week.' : ''}</p>
          {sy.sessions.map(x => <details key={x.n} className="ui-acc"><summary><span>Session {x.n}</span> <small>Week {x.week}</small> <span>{x.title}</span></summary><div className="in">
            <h3>You will</h3><ul>{x.objectives.map(o => <li key={o}>{o}</li>)}</ul>
            <h3>Flow (minutes)</h3><table className="ui-table"><tbody>{x.flow.map(([t, a]) => <tr key={t}><td>{t}</td><td>{a}</td></tr>)}</tbody></table>
            <p><b>Materials:</b> {x.materials}</p><p><b>You deliver:</b> {x.output}</p></div></details>)}</section>}

        {sy && !sy.draft && <section id="assessment" className="ui-sec" aria-labelledby="h-assessment"><h2 id="h-assessment">How you are assessed</h2>
          <table className="ui-table"><thead><tr><th>Marks</th><th>Criterion</th><th>What strong work looks like</th></tr></thead><tbody>{sy.assessment.map(a => <tr key={a.criterion}><td>{a.marks}</td><td><b>{a.criterion}</b></td><td>{a.looksLike}</td></tr>)}</tbody></table>
          <p>{sy.weighting}</p><p>{sy.portfolio}</p></section>}

        {p.assessment && <section id="assess" className="ui-sec" aria-labelledby="h-assess"><h2 id="h-assess">How you are assessed</h2>
          <table className="ui-table"><thead><tr><th>Dimension</th><th>Weight</th><th>Evidence</th></tr></thead><tbody>{p.assessment.rows.map(([a, w, e]) => <tr key={a}><td><b>{a}</b></td><td>{w}</td><td>{e}</td></tr>)}</tbody></table>
          <p>{p.assessment.scoring}</p><p><b>{p.assessment.passRule}</b></p>
          <h3>Mandatory gates</h3><ul>{p.assessment.gates.map(g => <li key={g}>{g}</li>)}</ul><p>{p.assessment.gatesNote}</p>
          <p>{p.assessment.individual}</p><p>{p.assessment.reassessment}</p></section>}

        <section id="tools" className="ui-sec" aria-labelledby="h-tools"><h2 id="h-tools">Tools</h2><p>{p.stack}</p>{p.compute && <p>Compute: {p.compute}</p>}
          <p>{p.hardware ?? 'Software and compute only. No physical hardware to buy.'}</p></section>
        {p.included && <section id="included" className="ui-sec" aria-labelledby="h-included"><h2 id="h-included">What is included (proposed)</h2><p>{p.included.intro}</p>
          <table className="ui-table"><thead><tr><th>Resource</th><th>Proposed</th><th>How it works</th></tr></thead><tbody>{p.included.rows.map(([a, b, c]) => <tr key={a}><td><b>{a}</b></td><td>{b}</td><td>{c}</td></tr>)}</tbody></table>
          <ul>{p.included.notes.map(n => <li key={n}>{n}</li>)}</ul></section>}

        {p.capstone && <section id="capstone" className="ui-sec" aria-labelledby="h-capstone"><h2 id="h-capstone">Capstone and defence</h2><p>{p.capstone.charAt(0).toUpperCase() + p.capstone.slice(1)}</p></section>}
        <p className="ui-note">Planned programme. Dates, fee and intake are confirmed by a counsellor. Unless a programme page says otherwise, first cohorts are for learners aged 18 and over.</p>
      </div>
      <aside className="ui-aside" aria-label="Programme facts"><dl>
                <div><dt>Who it is for</dt><dd>{p.audience}</dd></div>{p.roles && <div><dt>Builds a foundation for</dt><dd>{p.roles}</dd></div>}</dl>
        {brochure && <BrochureButton programme={p.slug} title={p.title} />}
        <p className="ui-aside__more"><a href="/school/diagnostic">Take the diagnostic</a><a href={'/school/contact?interest=' + encodeURIComponent(p.title)}>Ask about the next intake</a></p></aside>
      </div>
    </div></main><EducationFooter /></>;
}
