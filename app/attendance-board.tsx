'use client';
import {CalendarClock} from 'lucide-react';
import {Gate, fmtDateTime, useLoad} from '@/app/portal-kit';
import {useState} from 'react';
import {Chip, PageHeader, Empty} from '@/app/ds';

/** Attendance for the people who mark it: classes waiting to be marked, what is coming up, and each batch's rate with the learners who need a conversation. */
export function AttendanceBoard({eyebrow, institute = false}: {eyebrow: string; institute?: boolean}) {
  const {data, state, error} = useLoad<any>('/api/ops?op=attendance-board');
  const reqs = useLoad<any>('/api/ops?op=attendance-requests');
  const an = useLoad<any>(institute ? '/api/ops?op=attendance-analytics' : null);
  const [note, setNote] = useState<Record<string, string>>({}), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null);
  async function decide(id: string, decision: 'approve' | 'reject') {
    const r = await fetch('/api/ops', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'decide-attendance-request', id, decision, note: note[id] ?? ''})});
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setMsg({t: 'err', m: j.error || 'The request could not be decided.'}); return; }
    setMsg({t: 'ok', m: decision === 'approve' ? 'Approved. The attendance is recorded.' : 'Rejected. The trainer has been told.'}); reqs.reload();
  }
  const tone: Record<string, 'warn' | 'ok' | 'neutral'> = {pending: 'warn', approved: 'ok', rejected: 'neutral'}, list: any[] = reqs.data?.requests ?? [];
  const classRow = (c: any, cta: string) => <tr key={c.id}><td>{fmtDateTime(c.starts)}</td><td>{c.topic || c.course_title}<br /><small>{c.course_title}</small></td><td>{c.batch}</td><td>{c.marked}/{c.members}</td><td>{c.starts > Date.now() + 6 * 3600_000 ? <small>Marking opens {fmtDateTime(c.starts - 6 * 3600_000)}</small> : <a className="btn" href={`/trainer/batch/${c.batch_id}?session=${c.id}`}>{cta}</a>}</td></tr>;
  const head = <thead><tr><th scope="col">When</th><th scope="col">Class</th><th scope="col">Batch</th><th scope="col">Marked</th><th scope="col"><span className="sr-only">Action</span></th></tr></thead>;
  return (
    <main id="main" className="st ds-page">
      <PageHeader eyebrow={eyebrow} title="Attendance" subtitle="Mark each class, then see how every batch is doing. Learners below 75% are listed so someone can follow up." />
      <Gate state={state} error={error} who="staff">{data && <>
        {institute && an.data && <section className="db-hero" aria-label="Institute attendance"><h2>Across the institute <small>(last {an.data.days} days)</small></h2>
          <div className="ds-stats">
            <div className="ds-stat"><div><small>Overall attendance</small><div className="ds-stat-value">{an.data.overall === null ? '—' : an.data.overall + '%'}</div></div></div>
            <div className="ds-stat"><div><small>Learners below {an.data.minimum}%</small><div className="ds-stat-value">{an.data.belowTotal}</div></div></div>
            <div className="ds-stat"><div><small>Classes not marked (past 12 hours)</small><div className="ds-stat-value">{an.data.unmarkedClasses}</div></div></div>
          </div>
          <div className="st-wrap"><table><thead><tr><th scope="col">Batch</th><th scope="col">Trainer</th><th scope="col">Classes held</th><th scope="col">Attendance</th><th scope="col">Present · Late · Absent · Excused</th><th scope="col">Below {an.data.minimum}%</th></tr></thead><tbody>
            {an.data.batches.map((b: any) => <tr key={b.id}><td><strong>{b.code}</strong><br /><small>{b.course}</small></td><td>{b.trainer ?? '—'}</td><td>{b.held}</td><td>{b.percent === null ? '—' : <Chip tone={b.percent < an.data.minimum ? 'warn' : 'ok'}>{b.percent}%</Chip>}</td><td><small>{b.present} · {b.late} · {b.absent} · {b.excused}</small></td><td>{b.below.length ? <ul className="plain">{b.below.slice(0, 4).map((l: any) => <li key={l.id}>{l.name} · {l.percent}%</li>)}{b.below.length > 4 && <li>and {b.below.length - 4} more</li>}</ul> : '—'}</td></tr>)}</tbody></table></div>
          {an.data.trainers.length > 0 && <p><strong>By trainer:</strong> {an.data.trainers.map((t: any) => `${t.trainer} ${t.percent === null ? '—' : t.percent + '%'}`).join(' · ')}</p>}
          {an.data.trend.length > 0 && <p><strong>Weekly trend (oldest first):</strong> {an.data.trend.map((w: any) => w.percent === null ? '—' : w.percent + '%').join(' → ')}</p>}
          <p><a className="btn ghost" href="/api/exports?op=attendance-compliance" download>Download the compliance report (CSV)</a></p></section>}
        {list.length > 0 && <section className="db-hero" aria-label="Late attendance requests"><h2>{reqs.data.canDecide ? `Late attendance requests (${list.filter(r => r.status === 'pending').length} waiting)` : 'Your late attendance requests'}</h2>
          {msg && <p className={'st-msg ' + msg.t} role={msg.t === 'err' ? 'alert' : 'status'}>{msg.m}</p>}
          <div className="st-wrap"><table><thead><tr><th scope="col">Class</th><th scope="col">Trainer</th><th scope="col">Proposed</th><th scope="col">Reason</th><th scope="col">Status</th></tr></thead><tbody>
            {list.map(r => <tr key={r.id}><td>{fmtDateTime(r.starts)}<br /><small>{r.batch}{r.topic ? ` · ${r.topic}` : ''}</small></td><td>{r.trainer}</td><td><small>{r.counts.present} present · {r.counts.late} late · {r.counts.absent} absent · {r.counts.excused} excused</small></td><td>{r.reason}</td>
              <td>{r.status === 'pending' && reqs.data.canDecide ? <div><label className="fld"><span className="sr-only">Note for the trainer</span><input value={note[r.id] ?? ''} maxLength={300} placeholder="Note (needed to reject)" onChange={e => setNote(n => ({...n, [r.id]: e.target.value}))} /></label> <button type="button" onClick={() => void decide(r.id, 'approve')}>Approve</button> <button type="button" className="sec" onClick={() => void decide(r.id, 'reject')}>Reject</button></div> : <><Chip tone={tone[r.status]}>{r.status === 'pending' ? 'Waiting' : r.status === 'approved' ? 'Approved' : 'Not approved'}</Chip>{r.decisionNote ? <><br /><small>{r.decisionNote}</small></> : null}</>}</td></tr>)}</tbody></table></div></section>}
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
