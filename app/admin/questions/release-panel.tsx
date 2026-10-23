'use client';
import {useEffect, useState} from 'react';

async function get(url: string) { const r = await fetch(url, {cache: 'no-store'}); const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Request failed'); return j; }

/** Results management for one published quiz: release or take back results for ONE batch assignment at a time, after a confirmation that says what changes. */
export function ReleasePanel({quizId, busy, run}: {quizId: string; busy: boolean; run: (body: unknown, ok: string) => Promise<void>}) {
  const [rows, setRows] = useState<any[] | null>(null), [err, setErr] = useState(''), [tick, setTick] = useState(0);
  useEffect(() => { let off = false; get('/api/quiz?op=assignments').then(j => { if (off) return; setRows((j.batches || []).flatMap((b: any) => (b.assignments || []).filter((a: any) => a.quiz_id === quizId && a.status === 'active').map((a: any) => ({...a, code: b.code})))); }).catch(e => { if (!off) setErr(e.message); }); return () => { off = true; }; }, [quizId, tick]);
  const release = async (a: any) => {
    try {
      const p = await get(`/api/quiz?op=release-preview&id=${encodeURIComponent(quizId)}&assignmentId=${encodeURIComponent(a.id)}`);
      if (!p.attempts) { setErr('There are no unreleased submitted attempts for this assignment.'); return; }
      if (!confirm(`Release results for batch ${p.batch}?\n\n${p.attempts} submitted attempt${p.attempts === 1 ? '' : 's'} will become visible to learners. No other batch is affected. You can take the release back afterwards with "Undo release".`)) return;
      setErr(''); await run({action: 'release', quizId, assignmentId: a.id}, `Results released for ${p.batch} (${p.attempts} attempt${p.attempts === 1 ? '' : 's'}).`); setTick(t => t + 1);
    } catch (e) { setErr((e as Error).message); }
  };
  const undo = async (a: any) => {
    const n = a.submitted - a.unreleased;
    if (!confirm(`Undo the manual release for batch ${a.code}?\n\n${n} attempt${n === 1 ? '' : 's'} will be hidden from learners again. Results that show because the quiz is set to "immediately" or its closing time has passed stay visible.`)) return;
    setErr(''); await run({action: 'unrelease', quizId, assignmentId: a.id}, `Release undone for ${a.code}.`); setTick(t => t + 1);
  };
  if (err && !rows) return <p role="alert">{err}</p>;
  if (!rows) return <p role="status">Loading assignments…</p>;
  return <div>
    {err && <p role="alert" className="st-msg err">{err}</p>}
    {!rows.length ? <p className="cc-note">This quiz is not assigned to any active batch yet. Choose the batch and schedule on the Quizzes page.</p> : <table><thead><tr><th scope="col">Batch</th><th scope="col">Submitted</th><th scope="col">Released by staff</th><th scope="col" /></tr></thead><tbody>
      {rows.map(a => <tr key={a.id}><td>{a.code}</td><td>{a.submitted}</td><td>{a.submitted - a.unreleased}</td><td>
        {a.unreleased > 0 && <button disabled={busy} className="sec" onClick={() => void release(a)}>Release results</button>}{' '}
        {a.submitted - a.unreleased > 0 && <button disabled={busy} className="sec" onClick={() => void undo(a)}>Undo release</button>}</td></tr>)}</tbody></table>}
    <p className="cc-note">Results are released one batch at a time. Publishing alone does not assign this assessment.</p>
  </div>;
}
