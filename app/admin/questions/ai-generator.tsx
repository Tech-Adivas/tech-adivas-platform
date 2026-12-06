'use client';
import {useState} from 'react';
import * as V from '@tech-adivas-tass/platform-kit/lib/validate';
import {tiers} from '@/lib/course-content';
import {FieldError, aria, serverFields} from '@tech-adivas-tass/platform-kit/ui/fields';

type Cand = {question: any; notes: string[]};
const types = [['mcq', 'Single answer'], ['multi', 'Several answers'], ['sequence', 'Put in order'], ['match', 'Match the pairs']] as const;

async function post(body: unknown) {
  const r = await fetch('/api/quiz', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}), j = await r.json();
  if (!r.ok) throw Object.assign(new Error(j.error || 'Please try again.'), {fields: serverFields(j)}); return j;
}
const answerText = (q: any) => q.type === 'mcq' ? q.en.options[q.answer] : q.type === 'multi' ? (q.answer as number[]).map(i => q.en.options[i]).join(' | ')
  : q.type === 'sequence' ? q.en.items.join(' → ') : q.en.pairs.map((p: any) => `${p.l} = ${p.r}`).join(' | ');

/** Ask the AI for candidate questions. Nothing is saved until a person reviews them: save as drafts, or edit first. A different person approves, as always. */
export function AiGenerator({course, weeks, available, onEdit, onSaved}: {course: string; weeks: number; available: boolean; onEdit: (q: any) => void; onSaved: (message: string) => void}) {
  const [errs, setErrs] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [result, setResult] = useState<{candidates: Cand[]; rejected: string[]; remainingToday: number} | null>(null), [pick, setPick] = useState<Set<number>>(new Set());
  const clear = (n: string) => setErrs(e => { if (!(n in e)) return e; const {[n]: _, ...rest} = e; return rest; });

  async function generate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget);
    const c = V.check({topic: V.line(f.get('topic'), 3, 200, 'The topic'), objectives: String(f.get('objectives') || '').trim() ? V.paragraph(f.get('objectives'), 1, 600, 'The learning objectives') : {ok: true as const, value: ''}, count: V.integer(f.get('count'), 1, 10, 'The number of questions')});
    if (!c.ok) { setErrs(c.errors); return; } setErrs({}); setError(''); setBusy(true); setResult(null);
    try {
      const j = await post({action: 'ai-generate', courseId: course, week: Number(f.get('week')), topic: c.values.topic, objectives: c.values.objectives, difficulty: Number(f.get('difficulty')), type: f.get('type'), count: c.values.count, tier: f.get('tier')});
      setResult(j); setPick(new Set(j.candidates.map((_: Cand, i: number) => i)));
    } catch (x) { const fe = (x as any).fields || {}; if (Object.keys(fe).length) setErrs(fe); setError((x as Error).message); } finally { setBusy(false); }
  }
  async function saveSelected() {
    if (!result) return; setBusy(true); setError(''); let saved = 0; const failed: string[] = [];
    for (const i of [...pick].sort()) { try { await post({action: 'create-question', ...result.candidates[i].question}); saved++; } catch (x) { failed.push(`Candidate ${i + 1}: ${(x as Error).message}`); } }
    setBusy(false);
    if (failed.length) setError(failed.join(' ')); if (saved) { onSaved(`${saved} AI-assisted question${saved === 1 ? '' : 's'} saved as drafts. Check each answer, then send them for review.`); setResult(null); }
  }

  return (
    <details className="cc-mod"><summary>Generate questions with AI</summary>
      {!available ? <p className="cc-note" role="status">The AI question generator is switched off because the institute's AI provider key has not been configured yet. Write questions by hand or import a file instead.</p> : <div style={{display: 'grid', gap: 12, maxWidth: 900}}>
        <p className="cc-note">The AI proposes questions in English and Tamil. You review them, edit if needed, and save them as drafts; a different person approves them before any learner can see them. The AI's answers can be wrong, so check every answer.</p>
        <form onSubmit={generate} onInput={e => clear((e.target as HTMLInputElement).name)} noValidate>
          <label>Week<select name="week" defaultValue="1">{Array.from({length: weeks}, (_, i) => <option key={i + 1} value={i + 1}>Week {i + 1}</option>)}</select></label>
          <label>Topic<input name="topic" maxLength={200} placeholder="e.g. Recording a GST sales invoice" {...aria('ai-e-topic', errs.topic)} /><FieldError id="ai-e-topic" error={errs.topic} /></label>
          <label>Learning objectives <span>(optional)</span><textarea name="objectives" rows={2} maxLength={600} {...aria('ai-e-objectives', errs.objectives)} /><FieldError id="ai-e-objectives" error={errs.objectives} /></label>
          <label>Audience level<select name="tier" defaultValue="college">{tiers.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
          <label>Difficulty<select name="difficulty" defaultValue="2"><option value="1">Easy</option><option value="2">Medium</option><option value="3">Hard</option></select></label>
          <label>Question type<select name="type" defaultValue="mcq">{types.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label>How many (1 to 10)<input name="count" type="number" min={1} max={10} defaultValue={5} {...aria('ai-e-count', errs.count)} /><FieldError id="ai-e-count" error={errs.count} /></label>
          <button disabled={busy}>{busy ? 'Generating… this can take up to half a minute' : 'Generate questions'}</button>
        </form>
        {error && <p className="st-msg err" role="alert">{error}</p>}
        {result && <>
          <p role="status"><strong>{result.candidates.length}</strong> candidate{result.candidates.length === 1 ? '' : 's'} ready{result.rejected.length ? `; ${result.rejected.length} dropped by the quality check` : ''}. You can generate {result.remainingToday} more time{result.remainingToday === 1 ? '' : 's'} today.</p>
          {result.rejected.length > 0 && <details><summary>Why some were dropped</summary><ul>{result.rejected.map((r, i) => <li key={i}>{r}</li>)}</ul></details>}
          {result.candidates.map((c, i) => <article key={i} className="cc-lesson" style={{border: '1px solid #e2dfdb', borderRadius: 8, padding: 12}}>
            <label style={{display: 'flex', gap: 8, alignItems: 'center'}}><input type="checkbox" checked={pick.has(i)} onChange={e => setPick(p => { const s = new Set(p); if (e.target.checked) s.add(i); else s.delete(i); return s; })} /> <strong>{c.question.skill}</strong> <small>· {c.question.type} · week {c.question.week}</small></label>
            <p>{c.question.en.q}</p><p lang="ta">{c.question.ta.q}</p>
            <p><small><strong>Proposed answer:</strong> {answerText(c.question)}</small></p>
            <p><small><strong>Explanation:</strong> {c.question.en.explain}</small></p>
            <p><button type="button" className="sec" onClick={() => onEdit(c.question)}>Edit before saving</button></p></article>)}
          <div><button disabled={busy || !pick.size} onClick={() => void saveSelected()}>Save {pick.size} selected as drafts</button></div></>}
      </div>}
    </details>
  );
}
