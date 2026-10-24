'use client';
import {useState} from 'react';
import Link from 'next/link';
import {Msg, api, fmtDateTime} from '@/app/portal-kit';

/**
 * Live session controls for one class (staff): make a Google Meet link for a module week, remove it, and after the class attach the Drive recording to the module.
 * The recording becomes a draft module video; a different academic head or super administrator reviews and publishes it in Videos (the two-person rule).
 */
export function LivePanel({s, onChanged}: {s: any; onChanged: () => void}) {
  const [week, setWeek] = useState(String(s.module_week || 1)), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<any[] | null>(null), [paste, setPaste] = useState(''), [attached, setAttached] = useState(false);
  const made = !!s.meet_code, weeks = Math.max(1, Number(s.weeks) || 1);
  async function run(f: () => Promise<void>) { setBusy(true); setMsg(null); try { await f(); } catch (e) { setMsg({t: 'err', m: (e as Error).message}); } finally { setBusy(false); } }
  const make = () => run(async () => {
    if (made && !window.confirm('This replaces the current Meet link with a new one. Learners who saved the old one will need to use Join again. Continue?')) return;
    const r = await api('/api/ops', {action: 'schedule-meet', sessionId: s.id, week: Number(week), replace: made || !!s.meeting_url}); setMsg({t: 'ok', m: `Meet link created (${r.code}) for week ${r.week}. Learners join from the Join button.`}); onChanged();
  });
  const remove = () => run(async () => { await api('/api/ops', {action: 'remove-meet', sessionId: s.id}); setMsg({t: 'ok', m: 'Meet link and calendar event removed.'}); onChanged(); });
  const find = () => run(async () => { const r = await api('/api/ops', {action: 'recording-candidates', sessionId: s.id}); setFiles(r.files); if (!r.files.length) setMsg({t: 'err', m: 'No recording found in Drive yet. Google can take several minutes after the meeting ends. You can also paste the Drive link.'}); });
  const attach = (file: string) => run(async () => { const r = await api('/api/ops', {action: 'attach-recording', sessionId: s.id, file, week: Number(week)}); setAttached(true); setPaste(''); setMsg({t: 'ok', m: `Attached to week ${r.week} as a draft video.`}); });
  const ended = s.ends ? Number(s.ends) < Date.now() : Number(s.starts) < Date.now();
  return (
    <section style={{display: 'grid', gap: 8, width: 'min(640px, calc(100vw - 96px))', position: 'sticky', left: 12, margin: '8px 0 16px', textAlign: 'left', whiteSpace: 'normal'}} aria-label="Live session">
      <h3>Live session (Google Meet)</h3>
      <Msg m={msg} />
      <label>Module week for this class<select style={{maxWidth: '100%'}} value={week} onChange={e => setWeek(e.target.value)}>{Array.from({length: weeks}, (_, i) => <option key={i + 1} value={i + 1}>Week {i + 1}</option>)}</select></label>
      {made ? <p className="cc-note">Meet link made ({s.meet_code}{s.meet_source === 'stub' ? ', test link' : ''}) for week {s.module_week}. Learners see a Join button from 15 minutes before; their first Join marks attendance, and you can still change it.</p> : <p className="cc-note">No Meet link made here yet. A link pasted by hand below still works as before.</p>}
      <p>{!ended && <button type="button" disabled={busy} onClick={() => void make()}>{made ? 'Replace Meet link' : 'Create Meet link'}</button>} {made && <button type="button" className="sec" disabled={busy} onClick={() => void remove()}>Remove Meet link</button>}</p>
      {(ended || files) && <div>
        <p><button type="button" className="sec" disabled={busy} onClick={() => void find()}>Find the recording in Drive</button></p>
        {files?.length ? <ul>{files.map(f => <li key={f.id}>{f.name} <small>({f.created ? fmtDateTime(f.created) : 'time unknown'})</small> <button type="button" disabled={busy} onClick={() => void attach(f.id)}>Attach to week {week}</button></li>)}</ul> : null}
        <label>Or paste a Drive link<input type="url" value={paste} onChange={e => setPaste(e.target.value)} maxLength={300} placeholder="https://drive.google.com/file/d/..." /></label>
        <p><button type="button" className="sec" disabled={busy || !paste.trim()} onClick={() => void attach(paste)}>Attach pasted recording</button></p>
        {attached && <p className="cc-note">It is a draft. Send it for review in <Link href="/admin/videos">Videos</Link>; a different academic head or super administrator publishes it, and learners then see it in the week.</p>}
      </div>}
    </section>
  );
}
