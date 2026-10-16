'use client';
import {useEffect, useState} from 'react';
import {PageHeader} from '@/app/ds';

async function api(url: string, body?: unknown) {
  const r = await fetch(url, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {cache: 'no-store'});
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || 'Request failed');
  return j;
}
export default function TutorReports() {
  const [rows, setRows] = useState<any[] | null>(null), [err, setErr] = useState('');
  const load = () => api('/api/tutor?op=reports').then(d => setRows(d.reports)).catch(e => setErr(e.message));
  useEffect(() => { void load(); }, []);
  if (err) return <main id="main" className="st"><PageHeader eyebrow="Records" title="Tutor reports" /><p role="alert">{err}</p></main>;
  if (!rows) return <main id="main" className="st"><PageHeader eyebrow="Records" title="Tutor reports" /><p role="status">Loading…</p></main>;
  return <main id="main" className="st"><PageHeader eyebrow="Records" title="Tutor reports" />
    <p>Answers that learners flagged as wrong or unhelpful. You see only the reported exchange, not their wider conversations. Fix the underlying course content in the content studio if the material was unclear.</p>
    {!rows.length ? <p>No open reports.</p> : rows.map(r => <article key={r.id} className="cc-week" style={{margin: '0 0 16px'}}>
      <h2>{r.course_title}</h2>
      <p><strong>Question:</strong> <span style={{whiteSpace: 'pre-wrap'}}>{r.question || '—'}</span></p>
      <p><strong>Tutor answer:</strong> <span style={{whiteSpace: 'pre-wrap'}}>{r.answer}</span></p>
      <p><strong>Learner says:</strong> {r.reason}</p>
      <button onClick={async () => { await api('/api/tutor', {action: 'resolve', id: r.id}); await load(); }}>Mark as reviewed</button>
    </article>)}
  </main>;
}
