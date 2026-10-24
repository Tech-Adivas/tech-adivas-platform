'use client';
import Link from 'next/link';
import {modeLabel} from '@/lib/batch-labels';
import {useParams} from 'next/navigation';
import {Fragment, useEffect, useState} from 'react';
import {JoinButton} from '@/app/join-button';
import {LivePanel} from '@/app/live-panel';
import {Gate, Msg, api, fmtDateTime, useLoad} from '@/app/portal-kit';

/** The meeting link every class of an online batch uses, unless a class has its own. */
function BatchLink({batch, onSaved}: {batch: any; onSaved: () => void}) {
  const [url, setUrl] = useState(batch.default_meeting_url || ''), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [busy, setBusy] = useState(false);
  return (
    <form onSubmit={async e => { e.preventDefault(); setBusy(true); setMsg(null); try { await api('/api/ops', {action: 'set-batch-meeting', batchId: batch.id, url}); setMsg({t: 'ok', m: url.trim() ? 'Meeting link saved for every class of this batch.' : 'Meeting link removed.'}); onSaved(); } catch (er) { setMsg({t: 'err', m: (er as Error).message}); } finally { setBusy(false); } }} style={{display: 'grid', gap: 8, maxWidth: 640, margin: '8px 0 16px'}}>
      <label>Meeting link for this batch (Google Meet, Zoom, Teams...)<input type="url" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://meet.google.com/..." maxLength={500} /></label>
      <p className="cc-note">Learners reach it with a Join button from 15 minutes before each class. They never see the link on the page. A class can have its own link under "Online details".</p>
      <Msg m={msg} /><p><button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save meeting link'}</button></p>
    </form>
  );
}

/** One class's own link, recording and notes. Recording and notes are shown to this batch's learners after the class. */
function ClassDetails({s, onSaved}: {s: any; onSaved: () => void}) {
  const [f, setF] = useState({meetingUrl: s.meeting_url || '', recordingUrl: s.recording_url || '', notes: s.class_notes || ''}), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [busy, setBusy] = useState(false);
  return (
    <>
    <LivePanel s={s} onChanged={onSaved} />
    <form onSubmit={async e => { e.preventDefault(); setBusy(true); setMsg(null); try { await api('/api/ops', {action: 'set-session-online', sessionId: s.id, ...f}); setMsg({t: 'ok', m: 'Saved.'}); onSaved(); } catch (er) { setMsg({t: 'err', m: (er as Error).message}); } finally { setBusy(false); } }} style={{display: 'grid', gap: 8, maxWidth: 640}}>
      <label>Link for this class only (leave empty to use the batch link)<input type="url" value={f.meetingUrl} onChange={e => setF({...f, meetingUrl: e.target.value})} maxLength={500} /></label>
      <label>Recording link (after the class)<input type="url" value={f.recordingUrl} onChange={e => setF({...f, recordingUrl: e.target.value})} maxLength={500} placeholder="https://drive.google.com/..." /></label>
      <label>Class notes for learners (homework, key points)<textarea rows={4} value={f.notes} onChange={e => setF({...f, notes: e.target.value})} maxLength={3000} /></label>
      <Msg m={msg} /><p><button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></p>
    </form>
    </>
  );
}

export default function BatchPage() {
  const {id} = useParams<{id: string}>();
  const roster = useLoad<any>(`/api/ops?op=roster&id=${id}`);
  const sessions = useLoad<any>(`/api/ops?op=sessions&id=${id}`);
  const [sheetId, setSheetId] = useState(''), [editing, setEditing] = useState('');
  useEffect(() => { const sid = new URLSearchParams(location.search).get('session'); if (sid) setSheetId(sid); }, []);   // arriving from the Attendance board opens that class
  const sheet = useLoad<any>(sheetId ? `/api/ops?op=sheet&id=${sheetId}` : null, [sheetId]);
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null);
  const open = (sid: string) => { setSheetId(sid); setMarks({}); setReason(''); setMsg(null); };
  async function save() {
    const entries = sheet.data.learners.map((l: any) => ({studentId: l.student_id, status: marks[l.student_id] || l.status || 'present'}));
    try { await api('/api/ops', {action: 'mark-attendance', sessionId: sheetId, entries, reason}); setMsg({t: 'ok', m: 'Attendance saved.'}); sessions.reload(); roster.reload(); } catch (e) { setMsg({t: 'err', m: (e as Error).message}); }
  }
  const now = Date.now();
  return (
    <>      <main id="main" className="st">
        <p><Link prefetch={false} className="ds-back" href="/trainer">← My batches</Link></p>
        <Gate state={roster.state} error={roster.error} who="staff">{roster.data && <>
          <h1>{roster.data.batch.code} · {roster.data.batch.course_title}</h1>
          <p className="cc-note">Download for your records: <a href={`/api/exports?op=roster&batch=${roster.data.batch.id}`} download>roster</a> · <a href={`/api/exports?op=attendance&batch=${roster.data.batch.id}`} download>attendance</a> · <a href={`/api/exports?op=results&batch=${roster.data.batch.id}`} download>results</a> (CSV, opens in Excel)</p>
          <p>{modeLabel(roster.data.batch.mode)} · {roster.data.learners.length} of {roster.data.batch.capacity} learners</p>
          {roster.data.batch.mode === 'online' && !['completed', 'cancelled'].includes(roster.data.batch.status) && <BatchLink batch={roster.data.batch} onSaved={() => roster.reload()} />}
          <h2>Learners</h2>
          {roster.data.learners.length ? <div className="st-wrap"><table><thead><tr><th scope="col">Learner</th><th scope="col">Attendance</th><th scope="col">Weeks completed</th></tr></thead><tbody>
            {roster.data.learners.map((l: any) => <tr key={l.id}><td><a href={`/trainer/learner/${l.id}`}>{l.name}</a></td><td>{l.attendance.percent === null ? '—' : l.attendance.percent + '%'}</td><td>{l.weeksDone}</td></tr>)}</tbody></table></div> : <p>No learners in this batch yet.</p>}
          <h2>Classes</h2>
          <Gate state={sessions.state} error={sessions.error} who="staff">{sessions.data && (sessions.data.sessions.length ? <div className="st-wrap"><table><thead><tr><th scope="col">When</th><th scope="col">Topic</th><th scope="col">Where</th><th scope="col">Status</th><th scope="col" /></tr></thead><tbody>
            {sessions.data.sessions.map((s: any) => <Fragment key={s.id}><tr><td>{fmtDateTime(s.starts)}</td><td>{s.topic || '—'}{s.recording_url ? <><br /><small>Recording added</small></> : null}</td><td>{s.room || ((roster.data?.batch?.mode === 'online' || s.meeting_url) ? 'Online' : 'Class')}</td><td>{s.status}</td><td>{s.status === 'scheduled' && (roster.data?.batch?.mode === 'online' || s.meeting_url) && <JoinButton c={{id: s.id}} staff />} {s.status !== 'cancelled' && s.starts < now + 6 * 3600_000 && <button onClick={() => open(s.id)}>{s.status === 'held' ? 'Edit attendance' : 'Take attendance'}</button>} {s.status !== 'cancelled' && <button type="button" className="sec" aria-expanded={editing === s.id} onClick={() => setEditing(editing === s.id ? '' : s.id)}>{editing === s.id ? 'Hide details' : 'Online details'}</button>}</td></tr>{editing === s.id && <tr><td colSpan={5}><ClassDetails s={s} onSaved={() => sessions.reload()} /></td></tr>}</Fragment>)}</tbody></table></div> : <p>No classes scheduled.</p>)}</Gate>
          {sheetId && <section className="db-hero"><h2>Attendance</h2><Msg m={msg} /><Gate state={sheet.state} error={sheet.error} who="staff">{sheet.data && <>
            <p>{fmtDateTime(sheet.data.session.starts)} {sheet.data.session.topic && `· ${sheet.data.session.topic}`}</p>
            <div className="st-wrap"><table><tbody>{sheet.data.learners.map((l: any) => <tr key={l.student_id}><td>{l.name}{l.joined_at ? <><br /><small>Clicked Join at {fmtDateTime(l.joined_at)}{l.clicks > 1 ? ` (${l.clicks} times)` : ''}</small></> : null}</td><td><label><span className="sr-only">Attendance for {l.name}</span><select value={marks[l.student_id] || l.status || 'present'} onChange={e => setMarks(m => ({...m, [l.student_id]: e.target.value}))}><option value="present">Present</option><option value="late">Late</option><option value="absent">Absent</option><option value="excused">Excused</option></select></label></td></tr>)}</tbody></table></div>
            {sheet.data.learners.some((l: any) => l.joined_at) && <p><button type="button" className="sec" onClick={() => setMarks(m => ({...m, ...Object.fromEntries(sheet.data.learners.filter((l: any) => l.joined_at && !l.status).map((l: any) => [l.student_id, 'present']))}))}>Mark learners who clicked Join as present</button> <small>A Join click is only a hint. Check it, then save. Learners who did not click are not marked absent for you.</small></p>}
            {sheet.data.learners.some((l: any) => l.status) && <label className="fld"><span>Reason for any correction</span><input value={reason} maxLength={300} onChange={e => setReason(e.target.value)} placeholder="Needed only if you change a mark that was already saved" /></label>}
            <button onClick={save}>Save attendance</button></>}</Gate></section>}
        </>}</Gate>
      </main>
    </>
  );
}
