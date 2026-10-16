'use client';
import {Award, ClipboardCheck, Target} from 'lucide-react';
import {Gate, fmtDate, useLoad} from '@/app/portal-kit';
import {Card, Chip, Empty, PageHeader, Ring, Stat} from '@/app/ds';

const kind = (k: string) => k.replace('_', ' ');
const mark = (b: any) => `${b.score}/${b.maxScore} · ${b.percent}%`;

export default function Results() {
  const {data: d, state, error} = useLoad<any>('/api/learn?op=results');
  return (
    <>
      <main id="main" className="ds-page">
        <PageHeader eyebrow="Learn" title="My results" subtitle="Your quiz marks, course by course. A quiz mark appears once its results are released." />
        <Gate state={state} error={error}>{d && (d.courses.length ? <>
          <div className="ds-grid cols-2 ds-mb">
            <Stat icon={Target} label="Quiz average (best attempts)" value={d.overall.quizAverage === null ? '—' : d.overall.quizAverage + '%'} />
            <Stat icon={Award} tone="ok" label="Quizzes passed" value={`${d.overall.quizzesPassed} / ${d.overall.quizzesTaken}`} />

          </div>
          {d.courses.map((c: any) => (
            <Card key={c.courseId} className="ds-mb" title={<a className="ds-link" href={`/learn/course/${c.courseId}`}>{c.title}</a>}>
              <h3 className="ds-h3">Quizzes</h3>
              {c.quizzes.length ? <div className="st-wrap"><table><thead><tr><th scope="col">Quiz</th><th scope="col">Best mark</th><th scope="col">Result</th><th scope="col">Attempts</th><th scope="col">Last attempt</th></tr></thead><tbody>
                {c.quizzes.map((q: any) => <tr key={q.quizId}>
                  <td>{q.title}<br /><small>{kind(q.kind)}{q.week ? ` · week ${q.week}` : ''} · pass mark {q.passPercent}%</small></td>
                  <td>{q.best ? mark(q.best) : <em>Not released yet</em>}</td>
                  <td>{q.best ? <Chip tone={q.best.passed ? 'ok' : 'warn'}>{q.best.passed ? 'Passed' : 'Not passed yet'}</Chip> : '—'}{q.resultsPending && q.best ? <small> · newer attempt pending</small> : ''}</td>
                  <td>{q.attempts}</td><td>{q.latest ? fmtDate(q.latest.at) : '—'}</td></tr>)}</tbody></table></div>
                : <p>You have not taken a quiz in this course yet. <a href="/learn/quiz">See open quizzes</a>.</p>}
            </Card>))}
        </> : <Card><Empty icon={Award} title="No results yet" text="You are not enrolled in a course yet, so there is nothing to show." /></Card>)}</Gate>
      </main>
    </>
  );
}
