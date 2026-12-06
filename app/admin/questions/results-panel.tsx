'use client';
import {useCallback, useEffect, useState} from 'react';
import {Skeleton} from '@tech-adivas-tass/platform-kit/ui/skeleton';

async function call(url: string, body?: unknown) {
  const r = await fetch(url, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {cache: 'no-store'});
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Something went wrong. Please try again.'); return j;
}
const when = (ms: number | null) => (ms ? new Date(Number(ms)).toLocaleString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}) : '—');

/** One submitted attempt: every question with the learner's answer, the correct answer and the marks, and a form to adjust a question's marks with a reason. */
function AttemptDetail({id, onChanged, onClose}: {id: string; onChanged: () => void; onClose: () => void}) {
  const [a, setA] = useState<any>(null), [err, setErr] = useState(''), [ok, setOk] = useState(''), [editing, setEditing] = useState(''), [busy, setBusy] = useState(false);
  const load = useCallback(() => call('/api/quiz?op=staff-attempt&id=' + encodeURIComponent(id)).then(j => { setA(j.attempt); setErr(''); }).catch(e => setErr(e.message)), [id]);
  useEffect(() => { setA(null); setOk(''); void load(); }, [load]);
  if (!a) return err ? <p role="status">{err}</p> : <Skeleton />;
  return (
    <section className="qa-attempt" aria-label={`Attempt by ${a.learner}`}>
      <p><b>{a.learner}</b> · attempt {a.attempt_no}{a.late ? ' · late' : ''}{a.status === 'submitted' ? ` · ${a.score} / ${a.max_score} (pass mark ${a.pass_percent}%)` : ' · not submitted yet'} <button type="button" className="sec" onClick={onClose}>Close</button></p>
      {err && <p className="st-msg err" role="alert">{err}</p>}{ok && <p className="st-msg ok" role="status">{ok}</p>}
      <ol className="qa-qlist">{a.questions.map((q: any, i: number) => <li key={q.id}>
        <p><b>Q{i + 1}.</b> {q.text} <small>({q.skill})</small></p>
        <p>Answered: {q.yourAnswer}<br />Correct: {q.correctAnswer}<br />Marks: <b>{q.earned} / {q.max}</b>{q.overridden ? <small> · adjusted by staff</small> : q.correct ? ' · correct' : ''}</p>
        {editing === q.id ? <form style={{display: 'grid', gap: 8, maxWidth: 480}} onSubmit={async e => { e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setErr(''); try { await call('/api/quiz', {action: 'override', attemptId: id, questionId: q.id, marks: Number(f.get('marks')), reason: f.get('reason')}); setOk('Marks adjusted. The learner\'s score and the audit log are updated.'); setEditing(''); await load(); onChanged(); } catch (er) { setErr((er as Error).message); } finally { setBusy(false); } }}>
          <label>New marks (0 to {q.max})<input name="marks" type="number" min={0} max={q.max} step={1} defaultValue={q.earned} required /></label>
          <label>Reason (at least 10 characters; the learner and the audit log can see that marks were adjusted)<input name="reason" required minLength={10} maxLength={500} /></label>
          <p><button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save marks'}</button> <button type="button" className="sec" onClick={() => setEditing('')}>Cancel</button></p>
        </form> : a.status === 'submitted' && <p><button type="button" className="sec" onClick={() => { setEditing(q.id); setOk(''); }}>Adjust marks</button></p>}
      </li>)}</ol>
    </section>
  );
}

/** Results for one quiz: a summary, how each question went (item analysis), and every attempt with a way to open it. Trainers see their own batches' learners only. */
export function ResultsPanel({quizId}: {quizId: string}) {
  const [stats, setStats] = useState<any>(null), [rows, setRows] = useState<any[] | null>(null), [err, setErr] = useState(''), [open, setOpen] = useState('');
  const load = useCallback(() => Promise.all([call('/api/quiz?op=analytics&id=' + encodeURIComponent(quizId)), call('/api/quiz?op=staff-attempts&id=' + encodeURIComponent(quizId))]).then(([a, b]) => { setStats(a); setRows(b.attempts); setErr(''); }).catch(e => setErr(e.message)), [quizId]);
  useEffect(() => { setStats(null); setRows(null); void load(); }, [load]);
  if (err) return <p className="st-msg err" role="alert">{err}</p>;
  if (!stats || !rows) return <p role="status">Loading results…</p>;
  const hard = [...stats.questions].sort((x: any, y: any) => x.percentCorrect - y.percentCorrect);
  return (
    <div className="qa-resultspanel">
      <p><b>{stats.attempts}</b> submitted {stats.attempts === 1 ? 'attempt' : 'attempts'}{stats.averagePercent !== null ? <> · average <b>{stats.averagePercent}%</b></> : null}</p>
      {!!hard.length && <details><summary>How each question went ({hard.length} questions, hardest first)</summary>
        <div className="st-wrap"><table><thead><tr><th scope="col">Question</th><th scope="col">Skill</th><th scope="col">Asked</th><th scope="col">Correct</th><th scope="col">Most common wrong answers</th></tr></thead>
          <tbody>{hard.map((q: any) => <tr key={q.id}><td>{q.text || q.id}</td><td>{q.skill}</td><td>{q.asked}</td><td><b>{q.percentCorrect}%</b></td><td>{q.commonWrongOptions.length ? q.commonWrongOptions.map((w: any) => `${w.text ?? 'option ' + (w.option + 1)} (${w.count})`).join('; ') : '—'}</td></tr>)}</tbody></table></div>
        <p className="cc-note">Questions most learners get wrong may need a clearer lesson, or a better question. Low "correct" with one popular wrong answer often means the question is misleading.</p></details>}
      <details open><summary>Attempts ({rows.length})</summary>
        {open && <AttemptDetail id={open} onChanged={() => void load()} onClose={() => setOpen('')} />}
        {rows.length ? <div className="st-wrap"><table><thead><tr><th scope="col">Learner</th><th scope="col">Attempt</th><th scope="col">Status</th><th scope="col">Submitted</th><th scope="col">Score</th><th scope="col" /></tr></thead>
          <tbody>{rows.map((r: any) => <tr key={r.id}><td>{r.name}</td><td>{r.attempt_no}</td><td>{r.status}{Number(r.late) > 0 ? ' · late' : ''}</td><td>{when(r.submitted_at)}</td><td>{r.status === 'submitted' ? `${r.score} / ${r.max_score}` : '—'}</td><td>{r.status === 'submitted' && <button type="button" className="sec" onClick={() => setOpen(r.id)}>Review</button>}</td></tr>)}</tbody></table></div> : <p className="cc-note">No attempts yet.</p>}
      </details>
    </div>
  );
}
