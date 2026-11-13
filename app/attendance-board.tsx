'use client';
import {CalendarClock} from 'lucide-react';
import {Gate, fmtDateTime, useLoad} from '@/app/portal-kit';
import {Chip, PageHeader, Empty} from '@/app/ds';

/** Attendance for the people who mark it: classes waiting to be marked, what is coming up, and each batch's rate with the learners who need a conversation. */
export function AttendanceBoard({eyebrow}: {eyebrow: string}) {
  const {data, state, error} = useLoad<any>('/api/ops?op=attendance-board');
  const classRow = (c: any, cta: string) => <tr key={c.id}><td>{fmtDateTime(c.starts)}</td><td>{c.topic || c.course_title}<br /><small>{c.course_title}</small></td><td>{c.batch}</td><td>{c.marked}/{c.members}</td><td>{c.starts > Date.now() + 6 * 3600_000 ? <small>Marking opens {fmtDateTime(c.starts - 6 * 3600_000)}</small> : <a className="btn" href={`/trainer/batch/${c.batch_id}?session=${c.id}`}>{cta}</a>}</td></tr>;
  const head = <thead><tr><th scope="col">When</th><th scope="col">Class</th><th scope="col">Batch</th><th scope="col">Marked</th><th scope="col"><span className="sr-only">Action</span></th></tr></thead>;
  return (
    <main id="main" className="st ds-page">
      <PageHeader eyebrow={eyebrow} title="Attendance" subtitle="Mark each class, then see how every batch is doing. Learners below 75% are listed so someone can follow up." />
      <Gate state={state} error={error} who="staff">{data && <>
        <section className="db-hero"><h2>Waiting to be marked ({data.toMark.length})</h2>
          {data.olderUnmarked > 0 && <p role="status">{data.olderUnmarked} older class{data.olderUnmarked === 1 ? '' : 'es'} (more than {data.windowDays} days ago) still {data.olderUnmarked === 1 ? 'has' : 'have'} unmarked learners. Open the batch to review them.</p>}
          {!data.toMark.length ? <p>No class in the last {data.windowDays} days is waiting. Well done.</p> : <div className="st-wrap"><table>{head}<tbody>{data.toMark.map((c: any) => classRow(c, 'Mark attendance'))}</tbody></table></div>}</section>
        <section className="db-hero"><h2>Coming up</h2>
          {!data.upcoming.length ? <p>No classes are scheduled in the next day and a half.</p> : <div className="st-wrap"><table>{head}<tbody>{data.upcoming.map((c: any) => classRow(c, 'Take attendance'))}</tbody></table></div>}</section>
        <section className="db-hero"><h2>Active batches</h2>
          {!data.batches.length ? <Empty icon={CalendarClock} title="No batches" text="Your batches appear here with their attendance rate." /> : <div className="st-wrap"><table><thead><tr><th scope="col">Batch</th><th scope="col">Learners</th><th scope="col">Classes held</th><th scope="col">Attendance</th><th scope="col">Below {data.minimum}%</th><th scope="col"><span className="sr-only">Open</span></th></tr></thead><tbody>
            {data.batches.map((b: any) => <tr key={b.id}><td><strong>{b.code}</strong><br /><small>{b.course_title}</small></td><td>{b.members}</td><td>{b.held}</td><td>{b.percent === null ? '—' : <Chip tone={b.percent < data.minimum ? 'warn' : 'ok'}>{b.percent}%</Chip>}</td>
              <td>{b.low.length ? <ul className="plain">{b.low.map((l: any) => <li key={l.id}><a href={`/trainer/learner/${l.id}`}>{l.name}</a> · {l.percent}%</li>)}</ul> : '—'}</td>
              <td><a className="btn ghost" href={`/trainer/batch/${b.id}`}>Open batch</a> <a className="btn ghost" href={`/api/exports?op=attendance&batch=${b.id}`} download>CSV</a></td></tr>)}
          </tbody></table></div>}</section>
        {data.recent.length > 0 && <section className="db-hero"><h2>Recently marked</h2><div className="st-wrap"><table>{head}<tbody>{data.recent.map((c: any) => classRow(c, 'Review'))}</tbody></table></div></section>}
      </>}</Gate>
    </main>
  );
}
