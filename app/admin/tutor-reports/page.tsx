'use client';
import {useEffect, useState} from 'react';
import {PageHeader} from '@/app/ds';
import {Skeleton} from '@tech-adivas-tass/platform-kit/ui/skeleton';

async function api(url: string, body?: unknown) {
  const r = await fetch(url, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {cache: 'no-store'});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Request failed');
  return j;
}
export default function TutorReports() {
  const [data, setData] = useState<any>(null), [err, setErr] = useState(''), [course, setCourse] = useState(''), [page, setPage] = useState(1);
  const [notes, setNotes] = useState<Record<string, string>>({}), [busy, setBusy] = useState(''), [rowErr, setRowErr] = useState<Record<string, string>>({});
  const load = () => api(`/api/tutor?op=reports&page=${page}${course ? '&course=' + encodeURIComponent(course) : ''}`).then(d => { setData(d); setErr(''); }).catch(e => setErr(e.message));
  useEffect(() => { void load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [course, page]);
  const resolve = async (id: string) => {
    setBusy(id); setRowErr(e => ({...e, [id]: ''}));
    try { await api('/api/tutor', {action: 'resolve', id, note: notes[id] || ''}); await load(); }
    catch (e: any) { setRowErr(x => ({...x, [id]: e.message || 'Could not mark this report as reviewed. Try again.'})); }
    finally { setBusy(''); }
  };
  if (err) return <main id="main" className="st"><PageHeader eyebrow="Records" title="Tutor reports" /><p role="alert">{err}</p></main>;
  if (!data) return <main id="main" className="st"><PageHeader eyebrow="Records" title="Tutor reports" /><Skeleton /></main>;
  const rows: any[] = data.reports, pages = Math.max(1, Math.ceil(data.total / data.pageSize));
  return <main id="main" className="st"><PageHeader eyebrow="Records" title="Tutor reports" />
    <p>Answers that learners flagged as wrong or unhelpful. You see only the reported exchange, not their wider conversations. Fix the underlying course content in the content studio if the material was unclear.</p>
    <p><label>Course <select value={course} onChange={e => { setPage(1); setCourse(e.target.value); }}><option value="">All courses</option>{data.courses.map((c: any) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label> <span role="status">{data.total} open</span></p>
    {!rows.length ? <p>No open reports.</p> : rows.map(r => <article key={r.id} className="cc-week" style={{margin: '0 0 16px'}}>
      <h2>{r.course_title}</h2>
      <p><strong>Question:</strong> <span style={{whiteSpace: 'pre-wrap'}}>{r.question || '—'}</span></p>
      <p><strong>Tutor answer:</strong> <span style={{whiteSpace: 'pre-wrap'}}>{r.answer}</span></p>
      <p><strong>Learner says:</strong> {r.reason}</p>
      <p><label>Resolution note (optional)<br /><textarea rows={2} maxLength={500} value={notes[r.id] || ''} onChange={e => setNotes(n => ({...n, [r.id]: e.target.value}))} placeholder="What you checked or changed" style={{width: '100%'}} /></label></p>
      {rowErr[r.id] && <p role="alert">{rowErr[r.id]}</p>}
      <button disabled={busy === r.id} onClick={() => void resolve(r.id)}>{busy === r.id ? 'Saving…' : 'Mark as reviewed'}</button>
    </article>)}
    {pages > 1 && <p><button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button> Page {page} of {pages} <button disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button></p>}
  </main>;
}
