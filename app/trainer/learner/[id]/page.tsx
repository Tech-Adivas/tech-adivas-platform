'use client';
import {useParams} from 'next/navigation';
import {Gate, fmtDate, useLoad} from '@/app/portal-kit';

export default function LearnerView() {
  const {id} = useParams<{id: string}>();
  const {data: d, state, error} = useLoad<any>(`/api/ops?op=learner&id=${id}`);
  return (
    <>      <main id="main" className="st">
        <p><button className="sec" onClick={() => history.back()}>← Back</button></p>
        <Gate state={state} error={error} who="staff">{d && <>
          <h1>{d.learner.name}</h1>
          <section className="db-hero"><h2>Needs attention</h2>{d.attention.length ? <ul>{d.attention.map((a: string) => <li key={a}>{a}</li>)}</ul> : <p>Nothing to flag. Each flag states the fact it is based on; it is a prompt to talk to the learner, not a judgement.</p>}</section>
          <h2>Progress</h2>{d.courses.map((c: any) => <div key={c.courseId} className="db-prog"><strong>{c.title}</strong><div className="db-bar" role="img" aria-label={`${c.percent}% complete`}><span style={{width: c.percent + '%'}} /></div><small>{c.weeksDone} of {c.weeks} weeks · week {c.currentWeek} open</small></div>)}
          <h2>Attendance</h2><p>{d.attendance.percent === null ? 'No classes recorded yet.' : <><strong>{d.attendance.percent}%</strong> · present {d.attendance.present}, late {d.attendance.late}, absent {d.attendance.absent}, excused {d.attendance.excused}</>}</p>
          <h2>Verified practical skills</h2>{d.competencies?.length ? <ul>{d.competencies.map((k: any, i: number) => <li key={i}>{k.competency} <small>· {k.course} · {k.lab} · {k.verifier}</small></li>)}</ul> : <p>None verified yet.</p>}
          <h2>Quizzes</h2>{d.quizzes.length ? <ul>{d.quizzes.map((q: any, i: number) => <li key={i}>{q.title} · attempt {q.attempt_no} · {q.status === 'submitted' ? `${q.score}/${q.max_score}` : 'in progress'}</li>)}</ul> : <p>No attempts yet.</p>}
        </>}</Gate>
      </main>
    </>
  );
}
