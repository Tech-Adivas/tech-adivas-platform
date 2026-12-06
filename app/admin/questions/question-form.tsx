'use client';
import {useState} from 'react';
import {tiers, validateQuestionShape} from '@/lib/course-content';
import {FieldError, aria} from '@tech-adivas-tass/platform-kit/ui/fields';

type Kind = 'mcq' | 'multi' | 'sequence' | 'match';
const kinds: {id: Kind; label: string; help: string}[] = [
  {id: 'mcq', label: 'Single answer', help: 'Choose the one correct option.'},
  {id: 'multi', label: 'Several answers', help: 'Choose every correct option (at least two, but not all).'},
  {id: 'sequence', label: 'Put in order', help: 'Write the steps in the correct order; learners see them shuffled.'},
  {id: 'match', label: 'Match the pairs', help: 'Write each left item with its correct right item; learners see the right side shuffled.'},
];
const RANGE: Record<Kind, [number, number]> = {mcq: [3, 5], multi: [3, 5], sequence: [3, 6], match: [3, 5]};
const TAMIL = /[஀-௿]/;
type Row = {en: string; ta: string; en2: string; ta2: string; ok: boolean};
const blank = (): Row => ({en: '', ta: '', en2: '', ta2: '', ok: false});
const rows = (n: number) => Array.from({length: n}, blank);

/** Authoring form for one bilingual question. The server applies the same quality gate; this form shows its messages beside the fields. */
/** Turns a stored or AI-proposed question back into the form's fields, so it can be edited before saving. */
export function fromQuestion(q: any) {
  const type = (q.type as Kind) || 'mcq', en = q.en || {}, ta = q.ta || {};
  const list: Row[] = type === 'match' ? (en.pairs || []).map((p: any, i: number) => ({en: p.l || '', en2: p.r || '', ta: ta.pairs?.[i]?.l || '', ta2: ta.pairs?.[i]?.r || '', ok: false}))
    : type === 'sequence' ? (en.items || []).map((x: string, i: number) => ({en: x, ta: ta.items?.[i] || '', en2: '', ta2: '', ok: false}))
    : (en.options || []).map((x: string, i: number) => ({en: x, ta: ta.options?.[i] || '', en2: '', ta2: '', ok: Array.isArray(q.answer) ? q.answer.includes(i) : q.answer === i}));
  return {kind: type, list, f: {week: String(q.week ?? 1), tier: String(q.tier ?? tiers[0].id), skill: String(q.skill ?? ''), difficulty: String(q.difficulty ?? 1), marks: String(q.marks ?? 1), outcome: String(q.outcome ?? ''), qEn: String(en.q ?? ''), qTa: String(ta.q ?? ''), exEn: String(en.explain ?? ''), exTa: String(ta.explain ?? '')}};
}

export function QuestionForm({course, weeks, onSave, initial, source, submitLabel}: {course: string; weeks: number; onSave: (q: unknown) => Promise<void>; initial?: any; source?: 'ai_assisted_draft'; submitLabel?: string}) {
  const start = initial ? fromQuestion(initial) : null;
  const [kind, setKind] = useState<Kind>(start?.kind ?? 'mcq'), [list, setList] = useState<Row[]>(start?.list ?? rows(4));
  const [f, setF] = useState(start?.f ?? {week: '1', tier: tiers[0].id as string, skill: '', difficulty: '1', marks: '1', outcome: '', qEn: '', qTa: '', exEn: '', exTa: ''});
  const [errs, setErrs] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f, v: string) => { setF(x => ({...x, [k]: v})); setErrs(e => { const {[k]: _, ...rest} = e; return rest; }); };
  const setRow = (i: number, patch: Partial<Row>) => { setList(l => l.map((r, j) => (j === i ? {...r, ...patch} : r))); setErrs(e => { const {rows: _, ...rest} = e; return rest; }); };
  const [min, max] = RANGE[kind];
  const changeKind = (k: Kind) => { setKind(k); setList(l => { const [lo, hi] = RANGE[k]; const out = l.slice(0, hi).map(r => ({...r, ok: false})); while (out.length < lo) out.push(blank()); return out; }); setErrs({}); };

  const school = f.tier === 'school';   // Tamil is for school students only: other levels are written in English alone
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const found: Record<string, string> = {}, T = (s: string) => s.trim();
    if (T(f.skill).length < 2 || T(f.skill).length > 60) found.skill = 'Name the skill in 2 to 60 characters, for example "Saving files".';
    if (f.outcome && !/^O\d+$/.test(T(f.outcome))) found.outcome = 'Use a learning outcome id such as O1, or leave it empty.';
    for (const [k, label, lo, hi] of ([['qEn', 'The English question', 8, 600], ['qTa', 'The Tamil question', 8, 600], ['exEn', 'The English explanation', 8, 1200], ['exTa', 'The Tamil explanation', 8, 1200]] as const).filter(x => school || !x[0].endsWith('Ta'))) {
      const v = T(f[k]); if (v.length < lo) found[k] = `${label} must be at least ${lo} characters.`; else if (v.length > hi) found[k] = `${label} must be ${hi} characters or fewer.`;
    }
    if (school && !found.qTa && !TAMIL.test(f.qTa)) found.qTa = 'Write the Tamil question in Tamil script.';
    if (school && !found.exTa && !TAMIL.test(f.exTa)) found.exTa = 'Write the Tamil explanation in Tamil script.';
    const side = kind === 'match';
    const empty = list.some(r => !T(r.en) || (school && !T(r.ta)) || (side && (!T(r.en2) || (school && !T(r.ta2)))));
    const dup = new Set(list.map(r => T(side ? r.en2 : r.en).toLowerCase())).size !== list.length;
    if (empty) found.rows = side ? 'Fill in both sides of every pair, in English and in Tamil.' : kind === 'sequence' ? 'Fill in every step, in English and in Tamil.' : 'Fill in every option, in English and in Tamil.';
    else if (school && list.some(r => !TAMIL.test(r.ta) || (side && !TAMIL.test(r.ta2)))) found.rows = 'The Tamil columns must be written in Tamil script.';
    else if (dup) found.rows = side ? 'Every right-hand item must be different.' : 'Every ' + (kind === 'sequence' ? 'step' : 'option') + ' must be different.';
    const correct = list.flatMap((r, i) => (r.ok ? [i] : []));
    if (kind === 'mcq' && correct.length !== 1) found.answer = 'Mark exactly one option as correct.';
    if (kind === 'multi' && (correct.length < 2 || correct.length >= list.length)) found.answer = 'Mark at least two correct options, but not all of them.';
    const body = (l0: 'en' | 'ta') => { const lang = school ? l0 : 'en'; return {q: T(lang === 'en' ? f.qEn : f.qTa), explain: T(lang === 'en' ? f.exEn : f.exTa),
      ...(kind === 'match' ? {pairs: list.map(r => ({l: T(lang === 'en' ? r.en : r.ta), r: T(lang === 'en' ? r.en2 : r.ta2)}))} : kind === 'sequence' ? {items: list.map(r => T(lang === 'en' ? r.en : r.ta))} : {options: list.map(r => T(lang === 'en' ? r.en : r.ta))})}; };
    const q = {courseId: course, week: Number(f.week), tier: f.tier, type: kind, skill: T(f.skill), difficulty: Number(f.difficulty), marks: Number(f.marks), outcome: T(f.outcome) || undefined, en: body('en'), ta: body('ta'),
      answer: kind === 'mcq' ? correct[0] : kind === 'multi' ? correct : undefined, ...(source ? {source} : {})};
    if (!Object.keys(found).length) { const rest = validateQuestionShape({id: 'new', ...q}, weeks); if (rest.length) found.form = rest.slice(0, 3).map(x => x.replace(/^question new[.:]?\w*:? ?/, '')).join(' '); }
    setErrs(found); if (Object.keys(found).length) return;
    setBusy(true); try { await onSave(q); setF(x => ({...x, qEn: '', qTa: '', exEn: '', exTa: ''})); setList(rows(Math.max(min, list.length))); } catch { /* the page shows the server's message and the form keeps what was typed */ } finally { setBusy(false); }
  }

  const textArea = (k: 'qEn' | 'qTa' | 'exEn' | 'exTa', label: string, lang: string, rowsN = 3) => <label>{label}<textarea lang={lang} rows={rowsN} value={f[k]} maxLength={k.startsWith('q') ? 600 : 1200} onChange={e => set(k, e.target.value)} {...aria('qf-e-' + k, errs[k])} /><FieldError id={'qf-e-' + k} error={errs[k]} /></label>;
  return (
    <form onSubmit={submit} noValidate className="qf st-inline" style={{display: 'grid', gap: 12, maxWidth: 860}}>
      <div className="st-grid">
        <label>Type<select value={kind} onChange={e => changeKind(e.target.value as Kind)}>{kinds.map(k => <option key={k.id} value={k.id}>{k.label}</option>)}</select></label>
        <label>Week<select value={f.week} onChange={e => set('week', e.target.value)}>{Array.from({length: weeks}, (_, i) => <option key={i + 1} value={i + 1}>Week {i + 1}</option>)}</select></label>
        <label>Audience level<select value={f.tier} onChange={e => set('tier', e.target.value)}>{tiers.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
        <label>Difficulty<select value={f.difficulty} onChange={e => set('difficulty', e.target.value)}><option value="1">Easy</option><option value="2">Medium</option><option value="3">Hard</option></select></label>
        <label>Marks<select value={f.marks} onChange={e => set('marks', e.target.value)}>{[1, 2, 3, 4, 5].map(n => <option key={n}>{n}</option>)}</select></label>
        <label>Skill<input value={f.skill} maxLength={60} onChange={e => set('skill', e.target.value)} placeholder="e.g. Saving files" {...aria('qf-e-skill', errs.skill)} /><FieldError id="qf-e-skill" error={errs.skill} /></label>
        <label>Learning outcome <span>(optional)</span><input value={f.outcome} maxLength={6} onChange={e => set('outcome', e.target.value)} placeholder="O1" {...aria('qf-e-outcome', errs.outcome)} /><FieldError id="qf-e-outcome" error={errs.outcome} /></label>
      </div>
      <p className="cc-note">{kinds.find(k => k.id === kind)!.help} {school ? 'School-level questions are written in English and in Tamil.' : 'Tamil is used for school-level questions only, so this question is written in English.'}</p>
      <div className="st-grid">{textArea('qEn', 'Question (English)', 'en')}{school && textArea('qTa', 'கேள்வி (Tamil)', 'ta')}</div>
      <fieldset style={{display: 'grid', gap: 8}}><legend>{kind === 'match' ? 'Pairs' : kind === 'sequence' ? 'Steps in the correct order' : 'Options'} ({min} to {max})</legend>
        {list.map((r, i) => <div key={i} className="st-grid" style={{alignItems: 'end'}}>
          <label>{kind === 'match' ? `Left ${i + 1} (English)` : kind === 'sequence' ? `Step ${i + 1} (English)` : `Option ${i + 1} (English)`}<input value={r.en} maxLength={250} onChange={e => setRow(i, {en: e.target.value})} /></label>
          {kind === 'match' && <label>Right {i + 1} (English)<input value={r.en2} maxLength={250} onChange={e => setRow(i, {en2: e.target.value})} /></label>}
          {school && <label lang="ta">{kind === 'match' ? `இடது ${i + 1} (Tamil)` : kind === 'sequence' ? `படி ${i + 1} (Tamil)` : `தேர்வு ${i + 1} (Tamil)`}<input lang="ta" value={r.ta} maxLength={250} onChange={e => setRow(i, {ta: e.target.value})} /></label>}
          {school && kind === 'match' && <label lang="ta">வலது {i + 1} (Tamil)<input lang="ta" value={r.ta2} maxLength={250} onChange={e => setRow(i, {ta2: e.target.value})} /></label>}
          {(kind === 'mcq' || kind === 'multi') && <label style={{display: 'flex', gap: 6, alignItems: 'center'}}><input type={kind === 'mcq' ? 'radio' : 'checkbox'} name="correct" checked={r.ok} onChange={e => setList(l => l.map((x, j) => ({...x, ok: kind === 'mcq' ? j === i : j === i ? e.target.checked : x.ok})))} /> Correct</label>}
          {list.length > min && <button type="button" className="sec" onClick={() => setList(l => l.filter((_, j) => j !== i))} aria-label={`Remove row ${i + 1}`}>Remove</button>}
        </div>)}
        <FieldError id="qf-e-rows" error={errs.rows} /><FieldError id="qf-e-answer" error={errs.answer} />
        {list.length < max && <div><button type="button" className="sec" onClick={() => setList(l => [...l, blank()])}>Add another row</button></div>}
      </fieldset>
      <div className="st-grid">{textArea('exEn', 'Explanation shown after results (English)', 'en')}{school && textArea('exTa', 'விளக்கம் (Tamil)', 'ta')}</div>
      <FieldError id="qf-e-form" error={errs.form} />
      <div><button disabled={busy}>{busy ? 'Saving…' : submitLabel || 'Save as draft'}</button></div>
    </form>
  );
}
