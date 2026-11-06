'use client';
import {useParams} from 'next/navigation';
import {useState} from 'react';
import {Diagram} from '@/app/diagram';
import {TutorPanel} from '@/app/tutor-panel';
import {Gate, Msg, api, useLoad} from '@/app/portal-kit';
import {CourseLearning} from '@/app/course-learning';
import {WeekVideos, useCourseVideos} from '@/app/module-videos';
import '@/app/interactive-unit.css';

function InteractiveUnits({id}: {id: string}) {
  const {data} = useLoad<any>(`/api/learn?op=units&course=${encodeURIComponent(id)}`);
  if (!data?.units?.length) return null;
  return <section aria-labelledby="iu-list" className="iu-list"><h2 id="iu-list">Interactive practice</h2><ul>{data.units.map((u: any) => <li key={u.id}><a href={`/learn/unit/${encodeURIComponent(id)}/${encodeURIComponent(u.id)}`}><b>{u.title}</b><span>Week {u.week} · about {u.minutes} min · {u.complete ? (u.passed ? 'Complete' : 'Finished, review the weaker parts') : u.done ? `${u.done} of ${u.total} parts done` : 'Not started'}</span></a></li>)}</ul></section>;
}

export default function CoursePage() {
  const {id} = useParams<{id: string}>();
  const {data: d, state, error, reload} = useLoad<any>(`/api/learn?op=course&id=${encodeURIComponent(String(id))}`);
  const videos = useCourseVideos(String(id), !!d?.moduleVideos);
  const [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null);
  const mark = async (week: number) => { try { await api('/api/learn', {action: 'mark-week', courseId: id, week}); setMsg({t: 'ok', m: `Week ${week} marked complete.`}); reload(); } catch (e) { setMsg({t: 'err', m: (e as Error).message}); } };
  return (
    <>
      
      <main id="main" className="st ds-page">
        <Gate state={state} error={error}>{d && <>
          <p><a className="ds-back" href="/learn/home">← Dashboard</a></p>
          <h1>{d.progress.title}</h1>
          <p>{d.progress.weeksDone} of {d.progress.weeks} weeks complete · week {d.progress.currentWeek} is open{d.progress.behind >= 2 ? ` · you are ${d.progress.behind} weeks behind; catch up when you can` : ''}.</p>
          <div className="db-bar" role="img" aria-label={`${d.progress.percent}% complete`}><span style={{width: d.progress.percent + '%'}} /></div>
          <Msg m={msg} />
          <InteractiveUnits id={String(id)} />
          {!d.hasContent && <p className="st-msg err">The detailed weekly plan for this course has not been published yet. Your trainer will guide you in class.</p>}
          {d.outline ? <CourseLearning d={d} id={String(id)} reload={reload} say={(t, m) => setMsg({t, m})} /> : <>
          <h2>Weekly plan</h2>
          {d.weeks.map((w: any) => (
            <details key={w.n} className="cc-mod" open={w.open && !w.done && w.n === d.progress.nextWeek}>
              <summary>Week {w.n}: {w.title} <span>{w.done ? 'Completed' : w.open ? 'Open' : 'Opens later'}</span></summary>
              {w.open && w.lab ? <article className="cc-week"><dl>
                <div><dt>Theory</dt><dd><ul>{w.theory.map((t: string) => <li key={t}>{t}</li>)}</ul></dd></div>
                <div><dt>Lab</dt><dd>{w.lab}</dd></div>{w.homework && <div><dt>Homework</dt><dd>{w.homework}</dd></div>}{w.hours ? <div><dt>Time</dt><dd>{w.hours} hours{w.theoryHours ? ` (${w.theoryHours} theory, ${w.labHours} lab)` : ''}</dd></div> : null}
                <div><dt>Deliverable</dt><dd>{w.deliverable}</dd></div><div><dt>Checkpoint</dt><dd>{w.checkpoint}</dd></div></dl>
                <WeekVideos ctx={videos} week={w.n} />{!w.done && <button onClick={() => mark(w.n)}>I have finished week {w.n}</button>}</article>
                : w.open ? <><WeekVideos ctx={videos} week={w.n} />{!w.done && <button onClick={() => mark(w.n)}>I have finished week {w.n}</button>}</> : <p>This week opens as the course schedule reaches it.</p>}
            </details>
          ))}
          {!!d.lessons.length && <><h2>Lessons</h2>{d.lessons.map((l: any, i: number) => <article key={i} className="cc-lesson"><p className="cc-eyebrow">Week {l.week}</p><h3>{l.title}</h3><p>{l.explain}</p><Diagram d={l.diagram} /><h4>Step by step</h4><ol>{l.steps.map((s: string) => <li key={s}>{s}</li>)}</ol><h4>Worked example</h4><div className="cc-worked"><p><strong>Problem.</strong> {l.worked.problem}</p><p><strong>Solution.</strong> {l.worked.solution}</p></div><h4>Common mistakes</h4><ul>{l.mistakes.map((m: string) => <li key={m}>{m}</li>)}</ul></article>)}</>}
          </>}
          {d.outline && <WeekVideos ctx={videos} />}
          <TutorPanel courseId={String(id)} />
          <p><a href="/learn/quiz">Quizzes</a></p>
        </>}</Gate>
      </main>
    </>
  );
}
