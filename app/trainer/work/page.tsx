'use client';
import {useCallback, useEffect, useState} from 'react';
import {ClipboardList} from 'lucide-react';
import {Card, Chip, Empty, PageHeader, type Tone} from '@/app/ds';
import {Skeleton} from '@tech-adivas-tass/platform-kit/ui/skeleton';

/* Student work for trainers and the academic head: set work for a course or batch, then mark or return what learners submit. */
const day = (ms: number) => new Date(ms).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric'});
const tone: Record<string, Tone> = {submitted: 'warn', reviewed: 'ok', returned: 'info'};
const label: Record<string, string> = {submitted: 'Waiting for you', reviewed: 'Marked', returned: 'Returned'};
async function call(url: string, body?: unknown) {
  const r = await fetch(url, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {cache: 'no-store'});
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Something went wrong. Please try again.'); return j;
}

function Review({s, max, onDone}: {s: any; max: number; onDone: () => void}) {
  const [mode, setMode] = useState<'reviewed' | 'returned'>('reviewed'), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  return (
    <form onSubmit={async e => { e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setMsg(''); try { await call('/api/work', {action: 'review', id: s.id, outcome: mode, score: mode === 'reviewed' ? Number(f.get('score')) : undefined, feedback: f.get('feedback')}); onDone(); } catch (err) { setMsg((err as Error).message); } finally { setBusy(false); } }} style={{display: 'grid', gap: 8, maxWidth: 560, marginTop: 8}}>
      <div className="ds-seg" role="group" aria-label="Outcome"><button type="button" aria-pressed={mode === 'reviewed'} onClick={() => setMode('reviewed')}>Mark</button><button type="button" aria-pressed={mode === 'returned'} onClick={() => setMode('returned')}>Return for another attempt</button></div>
      {mode === 'reviewed' && <label>Score (0 to {max})<input name="score" type="number" min={0} max={max} step={1} required /></label>}
      <label>{mode === 'reviewed' ? 'Feedback (optional)' : 'What should the learner improve? (at least 10 characters)'}<textarea name="feedback" rows={3} maxLength={2000} required={mode === 'returned'} minLength={mode === 'returned' ? 10 : undefined} /></label>
      {msg && <p className="st-msg err" role="alert">{msg}</p>}
      <p><button type="submit" disabled={busy}>{busy ? 'Saving…' : mode === 'reviewed' ? 'Save mark' : 'Return to learner'}</button></p>
    </form>
  );
}

function Detail({id, onChanged, onClose}: {id: string; onChanged: () => void; onClose: () => void}) {
  const [w, setW] = useState<any>(null), [err, setErr] = useState(''), [reviewing, setReviewing] = useState('');
  const load = useCallback(() => call('/api/work?op=one&id=' + encodeURIComponent(id)).then(j => { setW(j.work); setErr(''); }).catch(e => setErr(e.message)), [id]);
  useEffect(() => { setW(null); void load(); }, [load]);
  if (!w) return <Card>{err ? <p role="status">{err}</p> : <Skeleton />}</Card>;
  const setStatus = (status: string) => call('/api/work', {action: 'update', id, status}).then(() => { void load(); onChanged(); }).catch(e => setErr(e.message));
  return (
    <Card title={w.title} action={<button type="button" className="sec" onClick={onClose}>Close</button>}>
      <p className="dk-note">{w.course}{w.batch ? ' · batch ' + w.batch : ' · whole course'} · {w.kind}{w.due ? ' · due ' + day(w.due) : ''} · {w.max_attempts} {w.max_attempts === 1 ? 'attempt' : 'attempts'} · out of {w.max_score} · <Chip tone={w.status === 'open' ? 'ok' : 'neutral'}>{w.status}</Chip></p>
      <p style={{whiteSpace: 'pre-wrap'}}>{w.brief}</p>
      <p>{w.status === 'open' ? <button type="button" className="sec" onClick={() => setStatus('closed')}>Close for submissions</button> : <button type="button" className="sec" onClick={() => setStatus('open')}>Re-open</button>} <button type="button" className="sec" onClick={() => { if (confirm('Archive this work? Learners will no longer see it.')) void setStatus('archived').then(onClose); }}>Archive</button></p>
      {err && <p className="st-msg err" role="alert">{err}</p>}
      {!w.submissions.length ? <p className="dk-note">Nothing has been submitted yet.</p> : w.submissions.map((s: any) => <section key={s.id} style={{borderTop: '1px solid var(--color-line)', paddingTop: 12, marginTop: 12}}>
        <p><b>{s.student}</b> · attempt {s.attempt} · {day(s.created)}{s.late ? ' · late' : ''} · <Chip tone={tone[s.status]}>{label[s.status]}</Chip>{s.status === 'reviewed' ? <> · <b>{s.score} / {w.max_score}</b></> : null}</p>
        {s.body && <p style={{whiteSpace: 'pre-wrap'}}>{s.body}</p>}
        {s.link && <p><a href={s.link} target="_blank" rel="noopener noreferrer">{s.link}</a></p>}
        {s.files.map((f: any) => <p key={f.id}><a href={'/api/files?id=' + f.id} download>{f.name}</a> <small>({Math.round(f.size / 1024)} KB)</small></p>)}
        {s.feedback && <p><small>Feedback{s.reviewed_by ? ' by ' + s.reviewed_by : ''}: {s.feedback}</small></p>}
        {s.status === 'submitted' && (reviewing === s.id ? <Review s={s} max={w.max_score} onDone={() => { setReviewing(''); void load(); onChanged(); }} /> : <p><button type="button" onClick={() => setReviewing(s.id)}>Review</button></p>)}
      </section>)}
    </Card>
  );
}

function NewWork({data, onDone}: {data: any; onDone: () => void}) {
  const [course, setCourse] = useState(''), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [busy, setBusy] = useState(false);
  return (
    <Card title="Set new work">
      <form onSubmit={async e => { e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setMsg(null); try {
        await call('/api/work', {action: 'create', courseId: course, batchId: f.get('batch') || undefined, title: f.get('title'), brief: f.get('brief'), kind: f.get('kind'), week: f.get('week') ? Number(f.get('week')) : undefined, due: f.get('due') ? new Date(String(f.get('due')) + 'T23:59:00+05:30').getTime() : undefined, maxAttempts: Number(f.get('attempts')), maxScore: Number(f.get('max')), allowText: f.get('text') === 'on', allowLink: f.get('link') === 'on', allowFile: f.get('file') === 'on'});
        setMsg({t: 'ok', m: 'Work set. The learners have been notified.'}); (e.target as HTMLFormElement).reset(); setCourse(''); onDone(); } catch (err) { setMsg({t: 'err', m: (err as Error).message}); } finally { setBusy(false); } }} style={{display: 'grid', gap: 10, maxWidth: 640}}>
        <label>Course<select value={course} required onChange={e => setCourse(e.target.value)}><option value="">Choose a course</option>{data.courses.map((c: any) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
        <label>For<select name="batch"><option value="">Every learner in the course</option>{data.batches.filter((b: any) => b.course_id === course).map((b: any) => <option key={b.id} value={b.id}>Batch {b.code} only</option>)}</select></label>
        <label>Title<input name="title" required minLength={3} maxLength={120} /></label>
        <label>What to do and how it is marked<textarea name="brief" rows={5} required minLength={20} maxLength={4000} /></label>
        <label>Type<select name="kind" defaultValue="project"><option value="project">Portfolio project</option><option value="lab">Lab</option><option value="assignment">Assignment</option></select></label>
        <label>Week (optional)<input name="week" type="number" min={1} max={104} /></label>
        <label>Due date (optional)<input name="due" type="date" /></label>
        <label>Attempts allowed<input name="attempts" type="number" min={1} max={5} defaultValue={2} required /></label>
        <label>Maximum score<input name="max" type="number" min={1} max={1000} defaultValue={100} required /></label>
        <fieldset style={{border: 0, padding: 0}}><legend>Learners may submit</legend><label><input type="checkbox" name="text" defaultChecked /> Written answer</label> <label><input type="checkbox" name="link" defaultChecked /> A link</label> <label><input type="checkbox" name="file" /> One file (works only once virus scanning is switched on)</label></fieldset>
        {msg && <p className={'st-msg ' + msg.t} role={msg.t === 'err' ? 'alert' : 'status'}>{msg.m}</p>}
        <p><button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Set work'}</button></p>
      </form>
    </Card>
  );
}

export default function StaffWork() {
  const [data, setData] = useState<any>(null), [err, setErr] = useState(''), [open, setOpen] = useState(''), [adding, setAdding] = useState(false);
  const load = useCallback(() => call('/api/work?op=staff').then(j => { setData(j); setErr(''); }).catch(e => setErr(e.message)), []);
  useEffect(() => { void load(); const id = new URLSearchParams(location.search).get('id'); if (id) setOpen(id); }, [load]);
  return (
    <main id="main" className="st ds-page">
      <PageHeader eyebrow="Teaching" title="Student work" subtitle="Set projects, labs and assignments, then mark or return what learners submit." actions={<button type="button" className="ds-btn" onClick={() => setAdding(a => !a)}>{adding ? 'Close' : 'Set new work'}</button>} />
      {err && <p role="alert">{err}</p>}
      {adding && data && <NewWork data={data} onDone={() => void load()} />}
      {open && <Detail id={open} onChanged={() => void load()} onClose={() => setOpen('')} />}
      <Card>
        {!data ? <Skeleton /> : !data.items.length ? <Empty icon={ClipboardList} title="No work set yet" text="Use 'Set new work' to give your learners a project or lab." />
          : <div className="dk-scroll"><table className="dk-table"><thead><tr><th>Work</th><th>For</th><th>Due</th><th className="num">Waiting</th><th className="num">Learners</th><th>Status</th><th /></tr></thead>
            <tbody>{data.items.map((w: any) => <tr key={w.id}><td><b>{w.title}</b><br /><small>{w.kind}</small></td><td>{w.course}{w.batch ? <><br /><small>batch {w.batch}</small></> : null}</td><td>{w.due ? day(w.due) : '—'}</td><td className="num">{w.waiting ? <><Chip tone="warn">{w.waiting}</Chip>{w.oldestWaiting ? <><br /><small>{(() => { const d = Math.floor((Date.now() - w.oldestWaiting) / 86400_000); return d >= 3 ? <strong style={{color: 'var(--color-danger, #b3261e)'}}>oldest {d} days</strong> : d >= 1 ? `oldest ${d} day${d === 1 ? '' : 's'}` : 'oldest today'; })()}</small></> : null}</> : 0}</td><td className="num">{w.learners}</td><td><Chip tone={w.status === 'open' ? 'ok' : 'neutral'}>{w.status}</Chip></td><td><button type="button" className="sec" onClick={() => { setOpen(w.id); window.scrollTo({top: 0, behavior: 'smooth'}); }}>Open</button></td></tr>)}</tbody></table></div>}
      </Card>
    </main>
  );
}
