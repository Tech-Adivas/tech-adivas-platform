'use client';
import {useEffect, useState} from 'react';

async function api(url: string, body?: unknown) {
  const r = await fetch(url, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {cache: 'no-store'});
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || 'Request failed');
  return j;
}
const kinds = [['diagnostic', 'Diagnostic'], ['daily_practice', 'Daily practice'], ['weekly', 'Weekly assessment'], ['module_test', 'Module test'], ['mid_course', 'Mid-course'], ['final', 'Final']];

export default function QuestionBank() {
  const [courses, setCourses] = useState<any[] | null>(null);
  const [course, setCourse] = useState('');
  const [status, setStatus] = useState('under_review');
  const [questions, setQuestions] = useState<any[]>([]);
  const [quizzes, setQuizzes] = useState<any[]>([]);
  const [pick, setPick] = useState<Record<string, Set<string>>>({});
  const [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null);
  const [denied, setDenied] = useState(false);

  useEffect(() => { api('/api/quiz?op=courses').then(j => { setCourses(j.courses || []); if (j.courses?.[0]) setCourse(j.courses[0].id); }).catch(() => setDenied(true)); }, []);
  const refresh = () => { if (!course) return; api(`/api/quiz?op=questions&course=${course}`).then(j => setQuestions(j.questions)).catch(e => setMsg({t: 'err', m: e.message})); api(`/api/quiz?op=quizzes&course=${course}`).then(j => setQuizzes(j.quizzes)).catch(() => setQuizzes([])); };
  useEffect(refresh, [course]);
  const run = async (body: unknown, ok: string) => { try { await api('/api/quiz', body); setMsg({t: 'ok', m: ok}); refresh(); } catch (e) { setMsg({t: 'err', m: (e as Error).message}); } };

  if (denied) return <main id="main" className="st"><h1>Question bank</h1><p role="alert">You do not have access to the question bank.</p></main>;
  if (!courses) return <main id="main" className="st"><h1>Question bank</h1><p role="status">Loading…</p></main>;
  const shown = questions.filter(q => q.review_status === status);
  const counts = (s: string) => questions.filter(q => q.review_status === s).length;
  const approved = questions.filter(q => ['approved', 'published'].includes(q.review_status));

  return (
    <main id="main" className="st">
      <h1>Question bank and quizzes</h1>
      <p>Questions move Draft, Under review, Approved. A different person must approve them. Only approved questions can be added to a quiz. Imported questions are AI-assisted drafts and need academic and Tamil review.</p>
      {msg && <p className={'st-msg ' + msg.t} role={msg.t === 'err' ? 'alert' : 'status'}>{msg.m}</p>}
      <label>Course <select value={course} onChange={e => setCourse(e.target.value)}>{courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label>

      <h2>Questions</h2>
      <div role="tablist" aria-label="Review status">{['draft', 'under_review', 'approved'].map(s => <button key={s} role="tab" aria-selected={status === s} className={status === s ? '' : 'sec'} onClick={() => setStatus(s)}>{s.replace('_', ' ')} ({counts(s)})</button>)}{' '}</div>
      {!shown.length ? <p>No questions in this state.</p> : <div className="st-wrap"><table><thead><tr><th scope="col">Week</th><th scope="col">Level</th><th scope="col">Type</th><th scope="col">Skill</th><th scope="col">Question</th><th scope="col">Action</th></tr></thead><tbody>
        {shown.slice(0, 60).map(q => <tr key={q.id}><td>{q.week}</td><td>{q.tier}</td><td>{q.type}</td><td>{q.skill}</td><td>{q.body.en.q}<br /><small lang="ta">{q.body.ta.q}</small>{q.source === 'ai_assisted_draft' && <><br /><small>AI-assisted draft</small></>}</td><td>
          {q.review_status === 'draft' && <button onClick={() => run({action: 'submit-question', id: q.id}, 'Sent for review.')}>Send for review</button>}
          {q.review_status === 'under_review' && <><button onClick={() => run({action: 'review-question', id: q.id, approve: true}, 'Approved.')}>Approve</button>{' '}<button className="sec" onClick={() => run({action: 'review-question', id: q.id, approve: false}, 'Returned to draft.')}>Return</button></>}
        </td></tr>)}
      </tbody></table></div>}
      {shown.length > 60 && <p>Showing the first 60 of {shown.length}.</p>}

      <h2>Quizzes</h2>
      <form onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget), closes = f.get('closes') ? new Date(String(f.get('closes'))).getTime() : 0; void run({action: 'create-quiz', courseId: course, title: f.get('title'), kind: f.get('kind'), durationMinutes: Number(f.get('dur')), poolSize: Number(f.get('pool')), maxAttempts: Number(f.get('att')), passPercent: Number(f.get('pass')), resultsRelease: f.get('release'), closes}, 'Quiz created as a draft.'); }} style={{display: 'grid', gap: 8, maxWidth: 560}}>
        <label>Title<input name="title" required minLength={3} maxLength={150} /></label>
        <label>Kind<select name="kind" defaultValue="weekly">{kinds.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
        <label>Duration (minutes)<input name="dur" type="number" min={1} max={300} defaultValue={20} required /></label>
        <label>Questions per attempt<input name="pool" type="number" min={1} max={100} defaultValue={5} required /></label>
        <label>Attempts allowed<input name="att" type="number" min={1} max={10} defaultValue={1} required /></label>
        <label>Pass mark (%)<input name="pass" type="number" min={0} max={100} defaultValue={50} required /></label>
        <label>Show results<select name="release" defaultValue="after_close"><option value="after_close">After the quiz closes</option><option value="immediate">Immediately after submitting</option><option value="manual">When I release them</option></select></label>
        <label>Closes at (needed for "after close")<input name="closes" type="datetime-local" /></label>
        <button>Create quiz</button>
      </form>
      {!!quizzes.length && <div className="st-wrap"><table><thead><tr><th scope="col">Quiz</th><th scope="col">State</th><th scope="col">Pool</th><th scope="col">Actions</th></tr></thead><tbody>
        {quizzes.map(q => <tr key={q.id}><td><strong>{q.title}</strong><br /><small>{q.kind} · {q.duration_minutes} min · {q.pool_size} per attempt · {q.max_attempts} attempt(s) · results {q.results_release.replace('_', ' ')}</small></td><td>{q.state.replace('_', ' ')}</td><td>{q.pool} approved question(s)</td><td>
          {['draft', 'under_review'].includes(q.state) && <details><summary>Choose questions</summary><div style={{maxHeight: 220, overflow: 'auto'}}>{approved.map(a => <label key={a.id} style={{display: 'flex', gap: 8}}><input type="checkbox" checked={pick[q.id]?.has(a.id) || false} onChange={e => setPick(p => { const s = new Set(p[q.id] || []); e.target.checked ? s.add(a.id) : s.delete(a.id); return {...p, [q.id]: s}; })} />W{a.week} · {a.skill}</label>)}</div><button onClick={() => run({action: 'set-pool', quizId: q.id, questionIds: [...(pick[q.id] || [])]}, 'Question pool saved.')}>Save pool</button></details>}
          {q.state === 'draft' && <button onClick={() => run({action: 'submit-quiz', quizId: q.id}, 'Sent for review.')}>Send for review</button>}
          {q.state === 'under_review' && <button onClick={() => run({action: 'approve-quiz', quizId: q.id}, 'Quiz approved.')}>Approve</button>}
          {q.state === 'approved' && <button onClick={() => run({action: 'publish-quiz', quizId: q.id}, 'Quiz published to enrolled learners.')}>Publish</button>}
          {q.state === 'published' && <button className="sec" onClick={() => run({action: 'release', quizId: q.id}, 'Results released.')}>Release results</button>}
        </td></tr>)}
      </tbody></table></div>}
    </main>
  );
}
