'use client';
import {modeLabel} from '@/lib/batch-labels';
import {useParams} from 'next/navigation';
import {useEffect, useState} from 'react';
import {Gate, Msg, api, fmtDateTime, useLoad} from '@/app/portal-kit';

export default function BatchPage() {
  const {id} = useParams<{id: string}>();
  const roster = useLoad<any>(`/api/ops?op=roster&id=${id}`);
  const sessions = useLoad<any>(`/api/ops?op=sessions&id=${id}`);
  const [sheetId, setSheetId] = useState('');
  useEffect(() => { const sid = new URLSearchParams(location.search).get('session'); if (sid) setSheetId(sid); }, []);   // arriving from the Attendance board opens that class
  const sheet = useLoad<any>(sheetId ? `/api/ops?op=sheet&id=${sheetId}` : null, [sheetId]);
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null);
  const open = (sid: string) => { setSheetId(sid); setMarks({}); setMsg(null); };
  async function save() {
    const entries = sheet.data.learners.map((l: any) => ({studentId: l.student_id, status: marks[l.student_id] || l.status || 'present'}));
    try { await api('/api/ops', {action: 'mark-attendance', sessionId: sheetId, entries}); setMsg({t: 'ok', m: 'Attendance saved.'}); sessions.reload(); roster.reload(); } catch (e) { setMsg({t: 'err', m: (e as Error).message}); }
  }
  const now = Date.now();
  return (
    <>      <main id="main" className="st">
        <p><a className="ds-back" href="/trainer">← My batches</a></p>
        <Gate state={roster.state} error={roster.error} who="staff">{roster.data && <>
          <h1>{roster.data.batch.code} · {roster.data.batch.course_title}</h1>
          <p className="cc-note">Download for your records: <a href={`/api/exports?op=roster&batch=${roster.data.batch.id}`} download>roster</a> · <a href={`/api/exports?op=attendance&batch=${roster.data.batch.id}`} download>attendance</a> · <a href={`/api/exports?op=results&batch=${roster.data.batch.id}`} download>results</a> (CSV, opens in Excel)</p>
          <p>{modeLabel(roster.data.batch.mode)} · {roster.data.learners.length} of {roster.data.batch.capacity} learners</p>
          <h2>Learners</h2>
          {roster.data.learners.length ? <div className="st-wrap"><table><thead><tr><th scope="col">Learner</th><th scope="col">Attendance</th><th scope="col">Weeks completed</th></tr></thead><tbody>
            {roster.data.learners.map((l: any) => <tr key={l.id}><td><a href={`/trainer/learner/${l.id}`}>{l.name}</a></td><td>{l.attendance.percent === null ? '—' : l.attendance.percent + '%'}</td><td>{l.weeksDone}</td></tr>)}</tbody></table></div> : <p>No learners in this batch yet.</p>}
          <h2>Classes</h2>
          <Gate state={sessions.state} error={sessions.error} who="staff">{sessions.data && (sessions.data.sessions.length ? <div className="st-wrap"><table><thead><tr><th scope="col">When</th><th scope="col">Topic</th><th scope="col">Where</th><th scope="col">Status</th><th scope="col" /></tr></thead><tbody>
            {sessions.data.sessions.map((s: any) => <tr key={s.id}><td>{fmtDateTime(s.starts)}</td><td>{s.topic || '—'}</td><td>{s.room || 'Online'}</td><td>{s.status}</td><td>{s.status !== 'cancelled' && s.starts < now + 6 * 3600_000 && <button onClick={() => open(s.id)}>{s.status === 'held' ? 'Edit attendance' : 'Take attendance'}</button>}</td></tr>)}</tbody></table></div> : <p>No classes scheduled.</p>)}</Gate>
          {sheetId && <section className="db-hero"><h2>Attendance</h2><Msg m={msg} /><Gate state={sheet.state} error={sheet.error} who="staff">{sheet.data && <>
            <p>{fmtDateTime(sheet.data.session.starts)} {sheet.data.session.topic && `· ${sheet.data.session.topic}`}</p>
            <div className="st-wrap"><table><tbody>{sheet.data.learners.map((l: any) => <tr key={l.student_id}><td>{l.name}</td><td><label><span className="sr-only">Attendance for {l.name}</span><select value={marks[l.student_id] || l.status || 'present'} onChange={e => setMarks(m => ({...m, [l.student_id]: e.target.value}))}><option value="present">Present</option><option value="late">Late</option><option value="absent">Absent</option><option value="excused">Excused</option></select></label></td></tr>)}</tbody></table></div>
            <button onClick={save}>Save attendance</button></>}</Gate></section>}
        </>}</Gate>
      </main>
    </>
  );
}
