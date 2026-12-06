'use client';
import Link from 'next/link';
import {modeLabel} from '@/lib/batch-labels';
import {useParams} from 'next/navigation';
import {Fragment, useEffect, useState} from 'react';
import {SessionExtras} from './session-extras';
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
  const reqs = useLoad<any>(sheetId ? `/api/ops?op=attendance-requests&id=${sheetId}` : null, [sheetId]);
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [reason, setReason] = useState('');
  const [times, setTimes] = useState<Record<string, {in?: string; out?: string}>>({});
  const [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null);
  const open = (sid: string) => { setSheetId(sid); setMarks({}); setTimes({}); setReason(''); setMsg(null); };
  // Times are typed as India clock times on the day of the class and sent as exact moments.
  const IST = 19_800_000, hhmm = (ms: number | null | undefined) => ms == null ? '' : new Date(ms + IST).toISOString().slice(11, 16);
  const atTime = (v: string, starts: number) => { const [h, m] = v.split(':').map(Number), day = Math.floor((starts + IST) / 86400_000) * 86400_000; return day + (h * 60 + m) * 60_000 - IST; };
  const setT = (id: string, k: 'in' | 'out', v: string) => setTimes(t => ({...t, [id]: {...t[id], [k]: v}}));
  async function save() {
    const entries = sheet.data.learners.map((l: any) => { const t = times[l.student_id] ?? {}, e: any = {studentId: l.student_id, status: marks[l.student_id] || l.status || 'present'}; if (t.in !== undefined) e.timeIn = t.in ? atTime(t.in, sheet.data.session.starts) : null; if (t.out !== undefined) e.timeOut = t.out ? atTime(t.out, sheet.data.session.starts) : null; return e; });
    try { await api('/api/ops', {action: 'mark-attendance', sessionId: sheetId, entries, reason}); setMsg({t: 'ok', m: 'Attendance saved.'}); sessions.reload(); roster.reload(); } catch (e) { setMsg({t: 'err', m: (e as Error).message}); }
  }
  async function sendRequest() {
    const entries = sheet.data.learners.map((l: any) => { const t = times[l.student_id] ?? {}, e: any = {studentId: l.student_id, status: marks[l.student_id] || l.status || 'present'}; if (t.in !== undefined) e.timeIn = t.in ? atTime(t.in, sheet.data.session.starts) : null; if (t.out !== undefined) e.timeOut = t.out ? atTime(t.out, sheet.data.session.starts) : null; return e; });
    try { await api('/api/ops', {action: 'request-attendance', sessionId: sheetId, entries, reason}); setMsg({t: 'ok', m: 'Request sent to the academic head. You will be told when it is decided.'}); setReason(''); reqs.reload(); } catch (e) { setMsg({t: 'err', m: (e as Error).message}); }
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
            {sessions.data.sessions.map((s: any) => <Fragment key={s.id}><tr><td>{fmtDateTime(s.starts)}</td><td>{s.topic || '—'}{s.recording_url ? <><br /><small>Recording added</small></> : null}</td><td>{s.room || ((roster.data?.batch?.mode === 'online' || s.meeting_url) ? 'Online' : 'Class')}</td><td>{s.status}</td><td>{s.status === 'scheduled' && (roster.data?.batch?.mode === 'online' || s.meeting_url) && <JoinButton c={{id: s.id}} staff />} {s.status !== 'cancelled' && (s.starts < now + 6 * 3600_000 ? <button onClick={() => open(s.id)}>{now > s.ends + 12 * 3600_000 ? 'Request approval' : s.status === 'held' ? 'Edit attendance' : 'Take attendance'}</button> : <span className="att-soon"><button type="button" disabled aria-describedby={`soon-${s.id}`}>Take attendance</button> <small id={`soon-${s.id}`}>Opens at {fmtDateTime(s.starts - 6 * 3600_000)} (6 hours before the class)</small></span>)} {s.status !== 'cancelled' && <button type="button" className="sec" aria-expanded={editing === s.id} onClick={() => setEditing(editing === s.id ? '' : s.id)}>{editing === s.id ? 'Hide details' : 'Online details'}</button>}</td></tr>{editing === s.id && <tr><td colSpan={5}><ClassDetails s={s} onSaved={() => sessions.reload()} /></td></tr>}</Fragment>)}</tbody></table></div> : <p role="status">No classes are scheduled for this batch yet. Trainers cannot schedule classes: ask your academic head or an administrator to add them under Batches, then Manage, then Schedule classes (one class on a date, or a weekly pattern). They appear here as soon as they are added.</p>)}</Gate>
          {sheetId && <section className="db-hero"><h2>Attendance</h2><Msg m={msg} /><Gate state={sheet.state} error={sheet.error} who="staff">{sheet.data && <>
            <p>{fmtDateTime(sheet.data.session.starts)} {sheet.data.session.topic && `· ${sheet.data.session.topic}`}</p>
            {(() => { const c: Record<string, number> = {present: 0, late: 0, absent: 0, excused: 0}; sheet.data.learners.forEach((l: any) => { c[marks[l.student_id] || l.status || 'present']++; }); return <p className="att-count" role="status"><strong>{c.present}</strong> present · <strong>{c.late}</strong> late · <strong>{c.absent}</strong> absent · <strong>{c.excused}</strong> excused <button type="button" className="sec" onClick={() => setMarks(Object.fromEntries(sheet.data.learners.map((l: any) => [l.student_id, 'present'])))}>Mark everyone present</button></p>; })()}
            <div className="st-wrap"><table><thead><tr><th scope="col">Learner</th><th scope="col">Attendance</th><th scope="col">Arrived</th><th scope="col">Left</th></tr></thead><tbody>{sheet.data.learners.map((l: any) => { const st = marks[l.student_id] || l.status || 'present', here = st === 'present' || st === 'late', t = times[l.student_id] ?? {}; return <tr key={l.student_id}><td>{l.name}{l.joined_at ? <><br /><small>Clicked Join at {fmtDateTime(l.joined_at)}{l.clicks > 1 ? ` (${l.clicks} times)` : ''}</small></> : null}</td><td><div className="att-seg" role="radiogroup" aria-label={`Attendance for ${l.name}`}>{([['present', 'Present'], ['late', 'Late'], ['absent', 'Absent'], ['excused', 'Excused']] as const).map(([v, w]) => <button key={v} type="button" role="radio" aria-checked={st === v} className={'att-opt att-' + v + (st === v ? ' on' : '')} onClick={() => setMarks(m => ({...m, [l.student_id]: v}))}>{w}</button>)}</div></td><td><label><span className="sr-only">Arrival time for {l.name}</span><input type="time" disabled={!here} value={t.in ?? hhmm(l.time_in)} onChange={e => setT(l.student_id, 'in', e.target.value)} /></label></td><td><label><span className="sr-only">Departure time for {l.name}</span><input type="time" disabled={!here} value={t.out ?? hhmm(l.time_out)} onChange={e => setT(l.student_id, 'out', e.target.value)} /></label></td></tr>; })}</tbody></table></div>
            <p><button type="button" className="sec" onClick={() => setTimes(t => ({...t, ...Object.fromEntries(sheet.data.learners.filter((l: any) => { const st = marks[l.student_id] || l.status || 'present'; return st === 'present' || st === 'late'; }).map((l: any) => [l.student_id, {...t[l.student_id], out: hhmm(sheet.data.session.ends)}]))}))}>Set everyone's departure to the class end ({hhmm(sheet.data.session.ends)})</button> <small>Optional. Arrival and departure are kept with each mark; the status still decides the attendance percentage.</small></p>
            {sheet.data.learners.some((l: any) => l.joined_at) && <p><button type="button" className="sec" onClick={() => { setMarks(m => ({...m, ...Object.fromEntries(sheet.data.learners.filter((l: any) => l.joined_at && !l.status).map((l: any) => [l.student_id, 'present']))})); setTimes(t => ({...t, ...Object.fromEntries(sheet.data.learners.filter((l: any) => l.joined_at && !l.status && l.time_in == null).map((l: any) => [l.student_id, {...t[l.student_id], in: hhmm(l.joined_at)}]))})); }}>Mark learners who clicked Join as present (arrival = Join time)</button> <small>A Join click is only a hint. Check it, then save. Learners who did not click are not marked absent for you.</small></p>}
            <SessionExtras sessionId={sheetId} onChanged={() => sheet.reload()} />
            {sheet.data.canMarkDirectly ? <>
            {sheet.data.learners.some((l: any) => l.status) && <label className="fld"><span>Reason for any correction</span><input value={reason} maxLength={300} onChange={e => setReason(e.target.value)} placeholder="Needed only if you change a mark that was already saved" /></label>}
            <button onClick={save}>Save attendance</button></> : (() => { const pending = reqs.data?.requests?.find((r: any) => r.status === 'pending'); return <div className="att-request">
            <p role="status"><strong>This class ended more than 12 hours ago.</strong> Attendance can be marked directly from 6 hours before a class until 12 hours after it ends. After that, send the marks to the academic head with the reason, and they are recorded once approved.</p>
            {pending ? <p className="st-msg ok" role="status">A request for this class is waiting for the academic head (sent {fmtDateTime(pending.created)}).</p> : <>
              <label className="fld"><span>Why is this attendance late or changing?</span><textarea value={reason} rows={3} maxLength={300} onChange={e => setReason(e.target.value)} placeholder="For example: the class register was with the substitute trainer" /></label>
              <button onClick={sendRequest} disabled={reason.trim().length < 10}>Send request to academic head</button></>}
            {reqs.data?.requests?.filter((r: any) => r.status !== 'pending').slice(0, 3).map((r: any) => <p key={r.id}><small>{r.status === 'approved' ? 'Approved' : 'Not approved'} by {r.decidedBy}{r.decisionNote ? `: ${r.decisionNote}` : ''}</small></p>)}</div>; })()}</>}</Gate></section>}
        </>}</Gate>
      </main>
    </>
  );
}
