'use client';
import {useState} from 'react';
import {defaultAssignmentRubric} from '@/lib/assignment-rubric';
import * as V from '@tech-adivas-tass/platform-kit/lib/validate';
import {FieldError, aria, serverFields} from '@tech-adivas-tass/platform-kit/ui/fields';

const areas = [['computer', 'Computer fundamentals'], ['tally', 'TallyPrime and GST'], ['accounting', 'Business accounting'], ['programming', 'Programming'], ['other', 'Other']] as const;

/** An assignment, or a practical lab (exercise files, an expected outcome and the skills the trainer will verify from accepted work). */
export function NewAssignment({course, onDone}: {course: string; onDone: (message: string) => void}) {
  const [kind, setKind] = useState<'assignment' | 'lab'>('assignment'), [errs, setErrs] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const clear = (n: string) => setErrs(e => { if (!(n in e)) return e; const {[n]: _, ...rest} = e; return rest; });

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = e.currentTarget, f = new FormData(form);
    const crit = [1, 2, 3].map(i => ({criterion: String(f.get('c' + i) || '').trim(), weight: Number(f.get('w' + i) || 0)})).filter(c => c.criterion || c.weight);
    const comps = String(f.get('competencies') || '').split('\n').map(x => x.trim()).filter(Boolean);
    const found: Record<string, string> = {};
    const c = V.check({title: V.line(f.get('title'), 3, 150, 'The title'), brief: V.paragraph(f.get('brief'), 20, 5000, 'The brief'), week: V.integer(f.get('week'), 1, 500, 'The week'), due: V.moment(f.get('due'), 'The due date', {future: true}),
      ...(kind === 'lab' ? {outcome: V.paragraph(f.get('outcome'), 10, 1000, 'The expected outcome')} : {})});
    if (!c.ok) Object.assign(found, c.errors);
    if (crit.length > 0 && (crit.length < 2 || crit.some(x => x.criterion.length < 3 || !Number.isInteger(x.weight) || x.weight < 1) || crit.reduce((a, x) => a + x.weight, 0) !== 100)) found.rubric = 'Give at least two criteria whose weights add up to 100, or clear all rows to use the suggested guide.';
    if (kind === 'lab' && (!comps.length || comps.length > 8 || comps.some(x => x.length < 3 || x.length > 120))) found.competencies = 'List 1 to 8 skills, one per line, each 3 to 120 characters.';
    const files = kind === 'lab' ? (f.getAll('exercise') as File[]).filter(x => x.size > 0) : [];
    if (files.length > 5) found.exercise = 'Attach up to 5 exercise files.'; else if (files.some(x => x.size > 10 * 1024 * 1024)) found.exercise = 'Each file can be up to 10 MB.';
    setErrs(found); if (Object.keys(found).length || !c.ok) return;
    setBusy(true); setError('');
    try {
      const ids: string[] = [];
      for (const file of files) {   // exercise files are uploaded as course teaching files first, then attached by id
        const up = new FormData(); up.set('courseId', course); up.append('files', file);
        const r = await fetch('/api/files', {method: 'POST', body: up}), j = await r.json(); if (!r.ok) throw new Error(`${file.name}: ${j.error || 'the upload failed'}`); ids.push(j.id);
      }
      const r = await fetch('/api/ops', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'create-assignment', deliveryMode: 'batch', courseId: course, week: c.values.week, title: c.values.title, brief: c.values.brief, rubric: crit, due: c.values.due,
        kind, ...(kind === 'lab' ? {labArea: f.get('area'), expectedOutcome: c.values.outcome, competencies: comps, exerciseFiles: ids} : {})})}), j = await r.json();
      if (!r.ok) { const fe = serverFields(j); if (Object.keys(fe).length) setErrs(fe); throw new Error(j.error || 'Please try again.'); }
      form.reset(); onDone(kind === 'lab' ? 'Practical lab saved as a draft.' : 'Assignment saved as a draft.');
    } catch (x) { setError((x as Error).message); } finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} onInput={e => { const name = (e.target as HTMLInputElement).name; clear(/^[cw][123]$/.test(name) ? 'rubric' : name); }} noValidate style={{display: 'grid', gap: 8, maxWidth: 680}}>
      <label>Type<select name="kind" value={kind} onChange={e => setKind(e.target.value as 'assignment' | 'lab')}><option value="assignment">Assignment</option><option value="lab">Practical lab (hands-on, with verified skills)</option></select></label>
      <label>Week<input name="week" type="number" min={1} defaultValue={1} {...aria('na-e-week', errs.week)} /><FieldError id="na-e-week" error={errs.week} /></label>
      <label>Title<input name="title" maxLength={150} {...aria('na-e-title', errs.title)} /><FieldError id="na-e-title" error={errs.title} /></label>
      <label>{kind === 'lab' ? 'The task (what the learner must do)' : 'Brief (what learners must do)'}<textarea name="brief" rows={4} maxLength={5000} {...aria('na-e-brief', errs.brief)} /><FieldError id="na-e-brief" error={errs.brief} /></label>
      {kind === 'lab' && <>
        <label>Lab area<select name="area" defaultValue="tally">{areas.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label>Expected outcome<textarea name="outcome" rows={3} maxLength={1000} placeholder="What a correct result looks like, e.g. the GST summary agrees with the control totals" {...aria('na-e-outcome', errs.outcome)} /><FieldError id="na-e-outcome" error={errs.outcome} /></label>
        <label>Skills to verify <span>(one per line, 1 to 8)</span><textarea name="competencies" rows={4} maxLength={1200} placeholder={'Posts a sales voucher with the correct GST\nReconciles a bank statement'} {...aria('na-e-competencies', errs.competencies)} /><FieldError id="na-e-competencies" error={errs.competencies} /></label>
        <label>Exercise files <span>(optional, up to 5, 10 MB each; learners enrolled in the course can download them)</span><input name="exercise" type="file" multiple {...aria('na-e-exercise', errs.exercise)} /><FieldError id="na-e-exercise" error={errs.exercise} /></label>
        <p className="cc-note">Do not attach answer keys here: exercise files can be downloaded by every learner in the course.</p></>}
      <fieldset key={course}><legend>Marking guide (ready to use)</legend><p>We have filled in a suggested guide for you. Keep it as it is, or adjust it to match this task. Weights must total 100%. If you clear every row, the suggested guide will be used when saving.</p>{[1, 2, 3].map(i => <div key={i} style={{display: 'flex', gap: 8, marginBottom: 6}}><input name={'c' + i} aria-label={`Marking criterion ${i}`} defaultValue={defaultAssignmentRubric(course)[i - 1].criterion} maxLength={150} placeholder={`Criterion ${i}`} style={{flex: 1}} /><input name={'w' + i} aria-label={`Weight of criterion ${i}, percent`} type="number" min={0} max={100} defaultValue={defaultAssignmentRubric(course)[i - 1].weight} placeholder="%" style={{width: 80}} /></div>)}<FieldError id="na-e-rubric" error={errs.rubric} /></fieldset>
      <label>Due date <span>(optional)</span><input name="due" type="date" {...aria('na-e-due', errs.due)} /><FieldError id="na-e-due" error={errs.due} /></label>
      {error && <p className="st-msg err" role="alert">{error}</p>}
      <button disabled={busy}>{busy ? 'Saving…' : 'Save draft'}</button>
    </form>
  );
}
