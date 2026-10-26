import {notFound} from 'next/navigation';
import {EducationHeader, EducationFooter} from '@/app/education';
import {pageMeta} from '@/lib/seo';
import {programmes, programmeBySlug, hoursLabel, capLabel, overlaps} from '@/lib/programmes';
import {publicCourseById} from '@/lib/taxonomy';
import {syllabi} from '@/lib/programme-syllabus';
import '@/app/next-hero.css';

export const dynamicParams = false;
export const generateStaticParams = () => programmes.map(p => ({code: p.slug}));
export async function generateMetadata({params}: {params: Promise<{code: string}>}) {
  const p = programmeBySlug((await params).code);
  return pageMeta({title: (p?.title ?? 'Programme') + '', description: p ? `${p.title}: a planned ${p.duration} ADIVAS programme with a week-by-week plan, the tools you use and a capstone you present and defend.`.slice(0, 160) : 'A planned ADIVAS programme.', path: '/school/programmes/' + (p?.slug ?? ''), noindex: true});
}

export default async function Page({params}: {params: Promise<{code: string}>}) {
  const p = programmeBySlug((await params).code);
  if (!p) notFound();
  const sy = syllabi[p.code], overlap = overlaps[p.code], live = overlap ? publicCourseById(overlap.courseId) : undefined;
  const facts: [string, string][] = [['Duration', p.duration], ['Hours', hoursLabel(p.hours)], ['Cohort', p.cap ? capLabel(p.cap) : 'Small cohort'], ['Who it is for', p.audience], ['Prepares you for', p.roles]];
  return <><EducationHeader />
    <main id="main" className="nx"><div className="nx-wrap nx-sec">
      <p className="nx-kick"><span className="nx-status">Planned</span> {p.code} · {p.tierName}</p>
      <h1>{p.title}</h1>
      {sy?.draft && <p className="nx-note" role="note" style={{display: "block", margin: "0 0 1.25rem"}}><b>Draft syllabus.</b> This plan is a first draft and has not yet been reviewed by the lead trainer. Sessions, tools and timings may change before the programme opens, and how you are assessed will be published once it is confirmed.</p>}
      <ul className="nx-later">{facts.filter(f => f[1]).map(([h, d]) => <li key={h}><strong>{h}</strong><span>{d}</span></li>)}</ul>
      <p className="nx-cta"><a className="nx-btn" href="/school/diagnostic">Take the diagnostic</a><a className="nx-ghost" href={'/school/contact?interest=' + encodeURIComponent(p.title)}>Ask about the next intake</a></p>

      {overlap && live && <section className="nx-proof" aria-labelledby="df"><h2 id="df">How this differs from our current course</h2>
        <p>{overlap.difference}</p><p>Our current course in this area: <a href={'/school/courses/' + live.id}>{live.title.split(' - ')[0]}</a>. A counsellor will help you choose between them.</p></section>}

      {sy ? <>
        <section className="nx-proof" aria-labelledby="sy"><h2 id="sy">How the programme works</h2>
          <p>{sy.intro}</p>
          <h3>What you can do at the end</h3><ul>{sy.outcomes.map(o => <li key={o}>{o}</li>)}</ul>
          <h3>The weekly rhythm</h3><ul>{sy.rhythm.map(([a, b]) => <li key={a}><b>{a}</b> {b}</li>)}</ul>
          <h3>Classroom rules</h3><ul>{sy.rules.map(r => <li key={r}>{r}</li>)}</ul></section>
        <section className="nx-proof" aria-labelledby="wk"><h2 id="wk">Week by week</h2>
          <ol className="nx-log">{sy.cases.map(c => <li key={c.week}><p><b>Week {c.week}</b> <strong>{c.case}</strong></p><p><b>Skills</b> {c.skills}</p><p><b>Sessions</b> {c.sessions}</p></li>)}</ol></section>
        <section className="nx-proof" aria-labelledby="ss"><h2 id="ss">Session by session</h2>
          <p>Eighteen sessions of 120 minutes. Open a session to see its objectives, its minute-by-minute flow and what you hand in.</p>
          {sy.sessions.map(x => <details key={x.n} className="nx-log"><summary><b>Session {x.n}</b> · Week {x.week} · {x.title}</summary>
            <p><b>You will</b></p><ul>{x.objectives.map(o => <li key={o}>{o}</li>)}</ul>
            <p><b>Flow (minutes)</b></p><ul>{x.flow.map(([t, a]) => <li key={t}>{t}: {a}</li>)}</ul>
            <p><b>Materials</b> {x.materials}</p><p><b>You deliver</b> {x.output}</p></details>)}</section>
        {!sy.draft && <section className="nx-proof" aria-labelledby="as"><h2 id="as">How you are assessed</h2>
          <ul>{sy.assessment.map(a => <li key={a.criterion}><b>{a.criterion}</b> ({a.marks} marks): {a.looksLike}</li>)}</ul>
          <p>{sy.weighting}</p><p>{sy.portfolio}</p></section>}
      </> : <section className="nx-proof" aria-labelledby="wk"><h2 id="wk">Week by week</h2>
        <ol className="nx-log">{p.weeks.map(w => <li key={w.week}>
          <p><b>Week {w.week}</b> <strong>{w.module}</strong></p>
          <p><b>You learn</b> {w.concepts}</p><p><b>You do</b> {w.lab}</p><p><b>You deliver</b> {w.deliverable}</p>
        </li>)}</ol></section>}

      <section className="nx-proof" aria-labelledby="st"><h2 id="st">Tools</h2><p>{p.stack}</p>{p.compute && <p className="nx-note">Compute: {p.compute}</p>}
        <p className="nx-note">Software and compute only. No physical hardware to buy.</p></section>
      {p.capstone && <section className="nx-proof" aria-labelledby="cp"><h2 id="cp">Capstone and defence</h2><p>{p.capstone.charAt(0).toUpperCase() + p.capstone.slice(1)}</p></section>}
      <p className="nx-note">Planned programme. Dates, fee and intake are confirmed by a counsellor.</p>
    </div></main><EducationFooter /></>;
}
