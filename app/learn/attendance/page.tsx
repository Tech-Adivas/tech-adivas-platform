'use client';
import {CalendarClock} from 'lucide-react';
import {useState} from 'react';
import {Gate, api, fmtDateTime, useLoad} from '@/app/portal-kit';
import {Chip, PageHeader, Empty, Stat} from '@/app/ds';
import {CalendarLink} from '@/app/calendar-link';
import {JoinButton} from '@/app/join-button';

const word: Record<string, [string, 'ok' | 'warn' | 'danger' | 'neutral']> = {present: ['Present', 'ok'], late: ['Late', 'warn'], absent: ['Absent', 'danger'], excused: ['Excused', 'neutral']};

/** What the learner can do about it: how many classes they can still miss, or must attend in a row, to be at the minimum. */
const outlook = (b: any, min: number) => {
  const a = b.present + b.late, n = a + b.absent; if (!n) return null;
  if (a * 100 >= min * n) { let k = 0; while (a * 100 >= min * (n + k + 1)) k++; return k ? `You can miss ${k} more class${k === 1 ? '' : 'es'} and stay at ${min}% or above.` : `Attend every coming class to stay at ${min}% or above.`; }
  let x = 0; while ((a + x) * 100 < min * (n + x) && x < 500) x++; return `Attend the next ${x} class${x === 1 ? '' : 'es'} in a row to get back to ${min}%.`;
};
const clock = (ms: number | null) => ms == null ? '—' : new Date(ms).toLocaleTimeString('en-IN', {timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit'});

/** The date as a small calendar tile (India time), so a list of classes reads at a glance. */
const tile = (ms: number) => ({day: new Date(ms).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', weekday: 'short'}), date: new Date(ms).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric'}), month: new Date(ms).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', month: 'short'})});

/** Per upcoming class: ask for leave, or (while the class is on) type the check-in code the trainer shows. */
function ClassActions({c, leave, onDone, join}: {c: any; leave: any[]; onDone: () => void; join: React.ReactNode}) {
  const [mode, setMode] = useState<'' | 'leave' | 'code'>(''), [text, setText] = useState(''), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [busy, setBusy] = useState(false);
  const now = Date.now(), open = now >= c.starts - 15 * 60_000 && now <= c.ends + 30 * 60_000, mine = leave.find(r => r.sessionId === c.id && r.status === 'pending');
  const ready = mode === 'leave' ? text.trim().length >= 10 : text.length === 6;
  async function send() {
    setBusy(true); setMsg(null);
    try { await api('/api/learn', mode === 'leave' ? {action: 'leave-request', sessionId: c.id, reason: text} : {action: 'check-in', sessionId: c.id, code: text}, {reason: true}); setMsg({t: 'ok', m: mode === 'leave' ? 'Leave request sent to your trainer.' : 'You are checked in.'}); setText(''); setMode(''); onDone(); }
    catch (e) { setMsg({t: 'err', m: (e as Error).message}); } finally { setBusy(false); }
  }
  return (
    <>
      <div className="att-class__btns">{join}{mine ? <Chip tone="warn">Leave requested</Chip> : mode === '' && <><button type="button" className="sec" onClick={() => setMode('leave')}>Request leave</button>{open && <button type="button" onClick={() => setMode('code')}>Check in with a code</button>}</>}</div>
      {msg && <p className={'att-note st-msg ' + msg.t} role={msg.t === 'err' ? 'alert' : 'status'}>{msg.m}</p>}
      {mode !== '' && <form className="leave-form" onSubmit={e => { e.preventDefault(); if (ready) void send(); }}>
        <label htmlFor={'lf-' + c.id}>{mode === 'leave' ? 'Why do you need leave?' : 'Code your trainer is showing'}</label>
        {mode === 'leave' ? <textarea id={'lf-' + c.id} value={text} rows={3} maxLength={300} placeholder="For example: a medical appointment that morning" onChange={e => setText(e.target.value)} autoFocus />
          : <input id={'lf-' + c.id} className="leave-code" value={text} inputMode="numeric" maxLength={6} placeholder="••••••" autoComplete="one-time-code" onChange={e => setText(e.target.value.replace(/\D/g, ''))} autoFocus />}
        <div className="leave-form__foot"><small>{mode === 'leave' ? `${text.trim().length}/300 · at least 10 characters. Your trainer decides and you will be told.` : 'The code works from 15 minutes before the class until 30 minutes after it ends.'}</small>
          <span><button type="button" className="link" onClick={() => { setMode(''); setText(''); setMsg(null); }}>Cancel</button> <button type="submit" disabled={busy || !ready}>{busy ? 'Sending…' : mode === 'leave' ? 'Send request' : 'Check in'}</button></span></div></form>}
    </>
  );
}

/** My attendance: the rate for each batch and every recent class with how it was marked. Marked by the trainer; the institute expects at least 75%. */
export default function MyAttendance() {
  const {data, state, error, reload} = useLoad<any>('/api/learn?op=attendance'), leaveList = useLoad<any>('/api/learn?op=my-leave'), leave: any[] = leaveList.data?.requests ?? [];
  return (
    <main id="main" className="st ds-page">
      <PageHeader eyebrow="Learning" title="My attendance" subtitle="Your trainer marks attendance for each class. The institute expects at least 75% in every batch." />
      <Gate state={state} error={error}>{data && <>
        {data.summary.some((b: any) => b.percent !== null && b.percent < data.minimum) && <p className="st-msg err" role="status">Your attendance is below {data.minimum}% in {data.summary.filter((b: any) => b.percent !== null && b.percent < data.minimum).map((b: any) => b.code).join(', ')}. Please attend the coming classes, or talk to your trainer if something is in the way.</p>}
        {!data.summary.length ? <Empty icon={CalendarClock} title="No batch yet" text="When you join a batch, your classes and attendance appear here." /> : <div className="ds-stats">{data.summary.map((b: any) => <Stat key={b.batch_id} icon={CalendarClock} tone={b.percent === null ? 'neutral' : b.percent < data.minimum ? 'warn' : 'ok'} label={`${b.course_title} · ${b.code}`} value={b.percent === null ? '—' : b.percent + '%'} hint={b.held ? `${b.present + b.late} of ${b.present + b.late + b.absent} counted classes attended${b.excused ? ` · ${b.excused} excused` : ''}. ${outlook(b, data.minimum) ?? ''}` : 'No classes held yet'} />)}</div>}
        {data.upcoming.length > 0 && <section className="db-hero att-next"><h2>Next classes</h2><ul className="att-classes">{data.upcoming.slice(0, 4).map((c: any) => { const t = tile(c.starts); return <li key={c.id} className="att-class"><div className="att-date" aria-hidden="true"><span>{t.day}</span><b>{t.date}</b><small>{t.month}</small></div>
          <div className="att-class__main"><strong>{c.topic || c.course_title}</strong><small>{fmtDateTime(c.starts)} · {c.batch} · {c.room || (c.online ? 'Online' : 'Class')}</small></div>
          <ClassActions c={c} leave={leave} onDone={() => { reload(); leaveList.reload(); }} join={<JoinButton c={c} />} /></li>; })}</ul></section>}
        {leave.length > 0 && <section className="db-hero"><h2>My leave requests</h2><ul className="plain">{leave.slice(0, 8).map((r: any) => <li key={r.id}>{fmtDateTime(r.starts)} · {r.batch}{r.topic ? ` · ${r.topic}` : ''}: <Chip tone={r.status === 'approved' ? 'ok' : r.status === 'pending' ? 'warn' : 'neutral'}>{r.status === 'approved' ? 'Approved' : r.status === 'pending' ? 'Waiting' : r.status === 'rejected' ? 'Not approved' : 'Withdrawn'}</Chip>{r.decisionNote ? <small> {r.decisionNote}</small> : null}{r.status === 'pending' && <> <button type="button" className="sec" onClick={async () => { await api('/api/learn', {action: 'leave-withdraw', id: r.id}).catch(() => {}); leaveList.reload(); }}>Withdraw</button></>}</li>)}</ul></section>}
        <section className="db-hero"><h2>Recent classes</h2>
          {!data.classes.length ? <p>No classes have been held yet.</p> : <div className="st-wrap"><table><thead><tr><th scope="col">Date</th><th scope="col">Class</th><th scope="col">Batch</th><th scope="col">Marked as</th><th scope="col">Arrived</th><th scope="col">Left</th><th scope="col">Time in class</th></tr></thead><tbody>
            {data.classes.map((c: any) => { const w = c.class_status === 'cancelled' ? ['Class cancelled', 'neutral'] as const : c.mine ? word[c.mine] : (['Not marked yet', 'neutral'] as const); return <tr key={c.id}><td>{fmtDateTime(c.starts)}</td><td>{c.topic || c.course_title}{c.recording_url ? <><br /><a href={c.recording_url} target="_blank" rel="noopener noreferrer">Watch the recording</a></> : null}{c.class_notes ? <details><summary>Class notes</summary><p style={{whiteSpace: 'pre-wrap'}}>{c.class_notes}</p></details> : null}</td><td>{c.batch}</td><td><Chip tone={w[1]}>{w[0]}</Chip></td><td>{clock(c.time_in)}</td><td>{clock(c.time_out)}{c.left_early && <> <Chip tone="warn">Left early</Chip></>}</td><td>{c.minutes == null ? '—' : `${c.minutes} min`}</td></tr>; })}
          </tbody></table></div>}</section>
      </>}</Gate>
      <CalendarLink />
    </main>
  );
}
