'use client';
import {useCallback, useEffect, useState} from 'react';
import {ClipboardList} from 'lucide-react';
import {Card, Chip, Empty, PageHeader, type Tone} from '@/app/ds';
import {Skeleton} from '@tech-adivas-tass/platform-kit/ui/skeleton';

/* My work: tasks set by trainers (projects, labs, assignments). Submit text, a link or one file; read the score and feedback; try again when work is returned. */
const day = (ms: number) => new Date(ms).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric'});
const tone: Record<string, Tone> = {submitted: 'info', reviewed: 'ok', returned: 'warn', none: 'neutral'};
const label: Record<string, string> = {submitted: 'Waiting for your trainer', reviewed: 'Marked', returned: 'Returned: try again', none: 'Not submitted'};
async function call(url: string, body?: unknown) {
  const r = await fetch(url, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {cache: 'no-store'});
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Something went wrong. Please try again.'); return j;
}

function Detail({id, onChanged, onClose}: {id: string; onChanged: () => void; onClose: () => void}) {
  const [w, setW] = useState<any>(null), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [busy, setBusy] = useState(false);
  const load = useCallback(() => call('/api/work?op=one&id=' + encodeURIComponent(id)).then(j => setW(j.work)).catch(e => setMsg({t: 'err', m: e.message})), [id]);
  useEffect(() => { setW(null); setMsg(null); void load(); }, [load]);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = e.currentTarget, f = new FormData(form), file = f.get('file') as File | null; setBusy(true); setMsg(null);
    try {
      if (file && file.size > 0) {
        if (file.size > 10 * 1024 * 1024) throw new Error('The file is larger than 10 MB.');
        const up = new FormData(); up.set('workId', id); up.set('body', String(f.get('body') || '')); up.set('link', String(f.get('link') || '')); up.append('files', file);
        const r = await fetch('/api/files', {method: 'POST', body: up}); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'The upload failed. Please try again.');
      } else await call('/api/work', {action: 'submit', id, body: f.get('body'), link: f.get('link')});
      setMsg({t: 'ok', m: 'Submitted. Your trainer will mark it and you will be notified.'}); form.reset(); await load(); onChanged();
    } catch (err) { setMsg({t: 'err', m: (err as Error).message}); } finally { setBusy(false); }
  }
  if (!w) return <Card>{msg?.m ? <p role="status">{msg?.m}</p> : <Skeleton />}</Card>;
  return (
    <Card title={w.title} action={<button type="button" className="sec" onClick={onClose}>Close</button>}>
      <p className="dk-note">{w.course}{w.batch ? ' · batch ' + w.batch : ''} · {w.kind}{w.due ? ' · due ' + day(w.due) : ''} · up to {w.max_attempts} {w.max_attempts === 1 ? 'attempt' : 'attempts'} · out of {w.max_score}</p>
      <p style={{whiteSpace: 'pre-wrap'}}>{w.brief}</p>
      {w.submissions.map((s: any) => <section key={s.id} style={{borderTop: '1px solid var(--color-line)', paddingTop: 12, marginTop: 12}}>
        <p><b>Attempt {s.attempt}</b> · {day(s.created)}{s.late ? ' · late' : ''} · <Chip tone={tone[s.status]}>{label[s.status]}</Chip>{s.status === 'reviewed' ? <> · <b>{s.score} / {w.max_score}</b></> : null}</p>
        {s.body && <p style={{whiteSpace: 'pre-wrap'}}>{s.body}</p>}
        {s.link && <p><a href={s.link} target="_blank" rel="noopener noreferrer">{s.link}</a></p>}
        {s.files.map((f: any) => <p key={f.id}><a href={'/api/files?id=' + f.id} download>{f.name}</a> <small>({Math.round(f.size / 1024)} KB)</small></p>)}
        {s.feedback && <div className="st-msg ok"><b>Feedback{s.reviewed_by ? ' from ' + s.reviewed_by : ''}:</b> <span style={{whiteSpace: 'pre-wrap'}}>{s.feedback}</span></div>}
      </section>)}
      {msg && <p className={'st-msg ' + msg.t} role={msg.t === 'err' ? 'alert' : 'status'}>{msg.m}</p>}
      {w.canSubmit ? <form onSubmit={submit} style={{display: 'grid', gap: 10, maxWidth: 640, marginTop: 14}}>
        <h3 style={{margin: 0}}>{w.submissions.length ? 'Submit your next attempt' : 'Submit your work'}</h3>
        {w.allow_text && <label>Your answer<textarea name="body" rows={6} maxLength={5000} /></label>}
        {w.allow_link && <label>Link (https://…, for example a shared folder, GitHub or a video)<input name="link" type="url" maxLength={500} autoComplete="off" /></label>}
        {w.allow_file && (w.filesEnabled ? <label>One file (PDF, image, document or zip, up to 10 MB)<input name="file" type="file" /></label> : <p className="dk-note">File uploads are not switched on yet. Share a link or write your answer.</p>)}
        <p><button type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Submit'}</button></p>
      </form> : <p className="dk-note">{w.status !== 'open' ? 'This work is closed for submissions.' : w.submissions.length && w.submissions[w.submissions.length - 1].status === 'submitted' ? 'Your submission is waiting for your trainer.' : w.submissions.length >= w.max_attempts ? 'You have used all your attempts.' : w.submissions.length ? 'This work has been marked.' : ''}</p>}
    </Card>
  );
}

export default function MyWork() {
  const [list, setList] = useState<any[] | null>(null), [err, setErr] = useState(''), [open, setOpen] = useState('');
  const load = useCallback(() => call('/api/work?op=mine').then(j => { setList(j.work); setErr(''); }).catch(e => setErr(e.message)), []);
  useEffect(() => { void load(); const id = new URLSearchParams(location.search).get('id'); if (id) setOpen(id); }, [load]);
  const now = Date.now();
  return (
    <main id="main" className="st ds-page">
      <PageHeader eyebrow="Learning" title="My work" subtitle="Projects, labs and assignments from your trainers. Submit, read your feedback, and try again if the work is returned." />
      {err && <p role="alert">{err}</p>}
      {open && <Detail id={open} onChanged={() => void load()} onClose={() => setOpen('')} />}
      <Card>
        {!list ? <Skeleton /> : !list.length ? <Empty icon={ClipboardList} title="No work set yet" text="When a trainer sets a project or lab for your course, it appears here with its due date. You can submit, read feedback and try again from this page." />
          : <div className="dk-scroll"><table className="dk-table"><thead><tr><th>Work</th><th>Course</th><th>Due</th><th>Status</th><th className="num">Score</th><th /></tr></thead>
            <tbody>{list.map(w => { const st = w.last_status || 'none'; return <tr key={w.id}><td><b>{w.title}</b><br /><small>{w.kind}{w.batch ? ' · batch ' + w.batch : ''}</small></td><td>{w.course}</td><td>{w.due ? <>{day(w.due)}{w.due < now && st === 'none' && w.status === 'open' ? <><br /><small>overdue</small></> : null}</> : '—'}</td><td><Chip tone={tone[st]}>{w.status === 'closed' && st === 'none' ? 'Closed' : label[st]}</Chip></td><td className="num">{w.last_score == null ? '—' : `${w.last_score} / ${w.max_score}`}</td><td><button type="button" className="sec" onClick={() => { setOpen(w.id); window.scrollTo({top: 0, behavior: 'smooth'}); }}>Open</button></td></tr>; })}</tbody></table></div>}
      </Card>
    </main>
  );
}
