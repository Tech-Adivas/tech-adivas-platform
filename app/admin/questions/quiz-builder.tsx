'use client';
import Link from 'next/link';
import {useState} from 'react';
import {QuestionReview} from './question-review';
import {ReleasePanel} from './release-panel';
import {ResultsPanel} from './results-panel';
import * as V from '@tech-adivas-tass/platform-kit/lib/validate';
import {FieldError, aria} from '@tech-adivas-tass/platform-kit/ui/fields';

const kinds = [['diagnostic', 'Diagnostic (a starting-point check)'], ['daily_practice', 'Daily practice (unlimited tries)'], ['weekly', 'Weekly checkpoint'], ['module_test', 'Module test'], ['mid_course', 'Mid-course test'], ['final', 'Final assessment']] as const;
const releases = [['after_close', 'After the quiz closes'], ['immediate', 'Immediately after submitting'], ['manual', 'When staff release them']] as const;
const stateLabel: Record<string, string> = {draft: 'Draft', under_review: 'Under review', approved: 'Approved', published: 'Published', archived: 'Archived'};
const kindLabel: Record<string, string> = {diagnostic: 'Diagnostic', daily_practice: 'Daily practice', weekly: 'Weekly checkpoint', module_test: 'Module test', mid_course: 'Mid-course test', final: 'Final assessment'};
const releaseLabel: Record<string, string> = {after_close: 'after the quiz closes', immediate: 'immediately', manual: 'when staff release them'};
const tierLabel: Record<string, string> = {school: 'School', college: 'College', professional: 'Professional'};
const localStamp = (t: number) => { if (!t) return ''; const d = new Date(t - new Date(t).getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); };
const snippet = (q: any) => String(q.body?.en?.q || '').slice(0, 90);

/** Author a quiz, choose its question pool, and move it through review, approval and publishing. Assigning it to batches is the trainer's step. */
export function QuizBuilder({course, weeks, me, size, quizzes, approved, questions, canReview, busy, run}: {course: string; weeks: number; me: string | null; size: number; quizzes: any[]; approved: any[]; questions: any[]; canReview: boolean; busy: boolean; run: (body: unknown, ok: string) => Promise<void>}) {
  const [errs, setErrs] = useState<Record<string, string>>({}), [kind, setKind] = useState<string>('weekly');
  const [editing, setEditing] = useState<string | null>(null), [editErrs, setEditErrs] = useState<Record<string, string>>({});
  const [pick, setPick] = useState<Record<string, Set<string>>>({});
  const chosen = (q: any): Set<string> => pick[q.id] ?? new Set<string>(q.poolIds || []);
  const clear = (n: string) => setErrs(e => { if (!(n in e)) return e; const {[n]: _, ...rest} = e; return rest; });

  function create(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget), release = String(f.get('release'));
    const week = f.get('week') === '' ? 0 : Number(f.get('week'));
    const c = V.check({
      title: V.line(f.get('title'), 3, 150, 'Quiz title'), dur: V.integer(f.get('dur'), 1, 300, 'Time allowed'), pool: V.integer(size, size, size, 'Questions per attempt'),
      att: V.integer(f.get('att'), kind === 'daily_practice' ? 0 : 1, 10, 'Attempts allowed'), pass: V.integer(f.get('pass'), 0, 100, 'Pass mark'),
      opens: V.moment(f.get('opens'), 'The opening time'), closes: V.moment(f.get('closes'), 'The closing time', {future: true}),
    });
    const found: Record<string, string> = c.ok ? {} : {...c.errors};
    if (kind === 'weekly' && !week) found.week = 'A weekly checkpoint belongs to a week. Choose which one.';
    if (c.ok && c.values.opens && c.values.closes && c.values.closes <= c.values.opens) found.closes = 'The closing time must be after the opening time.';
    if (c.ok && release === 'after_close' && !c.values.closes) found.closes = 'This quiz shows results after it closes, so it needs a closing time.';
    setErrs(found); if (Object.keys(found).length || !c.ok) return;
    const tier = String(f.get('tier') || '');
    void run({action: 'create-quiz', courseId: course, title: c.values.title, kind, week, tier: tier || null, durationMinutes: c.values.dur, poolSize: c.values.pool, maxAttempts: c.values.att, passPercent: c.values.pass, resultsRelease: release, opens: c.values.opens, closes: c.values.closes},
      'Quiz created as a draft. Choose its questions next.');
  }
  const field = (n: string) => aria('qb-e-' + n, errs[n]);
  function save(q: any, e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget), week = f.get('week') === '' ? 0 : Number(f.get('week'));
    const c = V.check({title: V.line(f.get('title'), 3, 150, 'Quiz title'), dur: V.integer(f.get('dur'), 1, 300, 'Time allowed'), att: V.integer(f.get('att'), q.kind === 'daily_practice' ? 0 : 1, 10, 'Attempts allowed'), pass: V.integer(f.get('pass'), 0, 100, 'Pass mark'), opens: V.moment(f.get('opens'), 'The opening time'), closes: V.moment(f.get('closes'), 'The closing time', {future: true})});
    const found: Record<string, string> = c.ok ? {} : {...c.errors};
    const rel = String(f.get('release'));
    if (c.ok && c.values.opens && c.values.closes && c.values.closes <= c.values.opens) found.closes = 'The closing time must be after the opening time.';
    if (c.ok && rel === 'after_close' && !c.values.closes) found.closes = 'This quiz shows results after it closes, so it needs a closing time in the future.';
    if (q.kind === 'weekly' && !week) found.week = 'A weekly checkpoint belongs to a week. Choose which one.';
    setEditErrs(found); if (Object.keys(found).length || !c.ok) return;
    void run({action: 'update-quiz', quizId: q.id, title: c.values.title, week, durationMinutes: c.values.dur, passPercent: c.values.pass, maxAttempts: c.values.att, resultsRelease: rel, opens: c.ok ? c.values.opens : 0, closes: c.ok ? c.values.closes : 0}, 'Quiz settings saved.').then(() => setEditing(null));
  }
  const efield = (n: string) => aria('qe-e-' + n, editErrs[n]);

  return (
    <>
      <div className="qa-heading"><h2>Assessments</h2><Link prefetch={false} href="/trainer/quizzes">Assign to a batch →</Link></div><ol className="qa-flow" aria-label="Assessment workflow"><li><strong>1 · Create</strong><span>Prepare one question set</span></li><li><strong>2 · Review</strong><span>Check questions and answers</span></li><li><strong>3 · Approve</strong><span>Independent approval, then publish</span></li><li><strong>4 · Assign</strong><span>Choose a batch and schedule</span></li></ol><p className="cc-note">Each card is one assessment. Prepared assessments already have their question set: review it here without selecting the questions again. Publication makes an approved assessment available to trainers; assigning it to a batch makes it available to learners.</p>
      <details className="cc-mod"><summary>Create an assessment</summary>
        <form className="qb" onSubmit={create} onInput={e => clear((e.target as HTMLInputElement).name)} noValidate>
          <label>Title<input name="title" maxLength={150} {...field('title')} /><FieldError id="qb-e-title" error={errs.title} /></label>
          <label>Kind<select name="kind" value={kind} onChange={e => { setKind(e.target.value); clear('att'); }}>{kinds.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label>Week<select name="week" defaultValue="" {...field('week')}><option value="">Whole course</option>{Array.from({length: weeks}, (_, i) => <option key={i + 1} value={i + 1}>Week {i + 1}</option>)}</select><FieldError id="qb-e-week" error={errs.week} /></label>
          <label>Audience level<select name="tier" defaultValue=""><option value="">Any level</option><option value="school">School</option><option value="college">College</option><option value="professional">Professional</option></select></label>
          <label>Time allowed (minutes)<input name="dur" type="number" inputMode="numeric" min={1} max={300} defaultValue={20} {...field('dur')} /><FieldError id="qb-e-dur" error={errs.dur} /></label>
          <label>Questions per attempt<input name="pool" value={size} readOnly aria-describedby="qb-pool-note" /><small id="qb-pool-note">Every quiz has exactly {size}. Choose {size} or more questions from the bank for it to draw from.</small></label>
          <label>Attempts allowed{kind === 'daily_practice' ? ' (0 = unlimited)' : ''}<input name="att" type="number" inputMode="numeric" min={kind === 'daily_practice' ? 0 : 1} max={10} defaultValue={kind === 'daily_practice' ? 0 : 1} key={kind} {...field('att')} /><FieldError id="qb-e-att" error={errs.att} /></label>
          <label>Pass mark (%)<input name="pass" type="number" inputMode="numeric" min={0} max={100} defaultValue={50} {...field('pass')} /><FieldError id="qb-e-pass" error={errs.pass} /></label>
          <label>Show results<select name="release" defaultValue="immediate">{releases.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label>Opens at <span>(optional)</span><input name="opens" type="datetime-local" {...field('opens')} /><FieldError id="qb-e-opens" error={errs.opens} /></label>
          <label>Closes at <span>(needed when results show after closing)</span><input name="closes" type="datetime-local" {...field('closes')} /><FieldError id="qb-e-closes" error={errs.closes} /></label>
          <button>Create assessment</button>
        </form></details>
      {!quizzes.length ? <p>No quizzes for this course yet.</p> : <div className="qa-list">
        {[...quizzes].sort((a,b)=>a.week-b.week).map(q => {
          const preparedIds: string[] = q.preparedPoolIds || [], prepared = preparedIds.map(id=>questions.find(x=>x.id===id)).filter(Boolean), preparedApproved = preparedIds.filter(id=>approved.some(x=>x.id===id)).length;
          const weekly = q.kind === 'weekly' && q.week > 0, usedIn = new Map<string, number>(); if (weekly) for (const o of quizzes) if (o.id !== q.id && o.kind === 'weekly' && o.week > 0 && o.week !== q.week && o.state !== 'archived') for (const id of o.poolIds || []) usedIn.set(id, o.week);
          const set = chosen(q), usable = approved.filter(a => (!q.tier || a.tier === q.tier) && (!weekly || (a.week <= q.week && !usedIn.has(a.id)))), taken = weekly ? approved.filter(a => (!q.tier || a.tier === q.tier) && usedIn.has(a.id)).length : 0, later = weekly ? approved.filter(a => (!q.tier || a.tier === q.tier) && a.week > q.week).length : 0, enough = q.pool >= q.pool_size && (!preparedIds.length || (q.poolIds?.length === preparedIds.length && preparedIds.every(id=>q.poolIds.includes(id)))), editable = ['draft', 'under_review'].includes(q.state), mine = q.created_by === me;
          return (
            <article className="qa-card" key={q.id} id={'assessment-'+q.id}>
              <header className="qa-card-head"><h3>{q.title}</h3><span className={'qb-review-state '+q.state}>{q.state==='published'?'Ready to assign':stateLabel[q.state] || q.state}</span></header><p className="qa-settings"><small>{kindLabel[q.kind] || q.kind}{q.week ? ` · week ${q.week}` : ''}{q.tier ? ` · ${tierLabel[q.tier] || q.tier}` : ''} · {q.duration_minutes} min · {q.pool_size} per attempt · pass {q.pass_percent}% · {q.max_attempts === 0 ? 'unlimited attempts' : `${q.max_attempts} attempt(s)`} · results {releaseLabel[q.results_release] || q.results_release}</small></p>
              {q.state === 'draft' && editing === q.id && <form className="qb" aria-label={'Edit ' + q.title} onSubmit={e => save(q, e)} noValidate>
                <label>Title<input name="title" maxLength={150} defaultValue={q.title} {...efield('title')} /><FieldError id="qe-e-title" error={editErrs.title} /></label>
                <label>Week<select name="week" defaultValue={q.week || ''} {...efield('week')}><option value="">Whole course</option>{Array.from({length: weeks}, (_, i) => <option key={i + 1} value={i + 1}>Week {i + 1}</option>)}</select><FieldError id="qe-e-week" error={editErrs.week} /></label>
                <label>Time allowed (minutes)<input name="dur" type="number" inputMode="numeric" min={1} max={300} defaultValue={q.duration_minutes} {...efield('dur')} /><FieldError id="qe-e-dur" error={editErrs.dur} /></label>
                <label>Pass mark (%)<input name="pass" type="number" inputMode="numeric" min={0} max={100} defaultValue={q.pass_percent} {...efield('pass')} /><FieldError id="qe-e-pass" error={editErrs.pass} /></label>
                <label>Attempts allowed{q.kind === 'daily_practice' ? ' (0 = unlimited)' : ''}<input name="att" type="number" inputMode="numeric" min={q.kind === 'daily_practice' ? 0 : 1} max={10} defaultValue={q.max_attempts} {...efield('att')} /><FieldError id="qe-e-att" error={editErrs.att} /></label>
                <label>Show results<select name="release" defaultValue={q.results_release}>{releases.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
                <label>Opens at <span>(optional)</span><input name="opens" type="datetime-local" defaultValue={localStamp(q.opens)} {...efield('opens')} /><FieldError id="qe-e-opens" error={editErrs.opens} /></label>
                <label>Closes at <span>(required when results show after closing; must be in the future)</span><input name="closes" type="datetime-local" defaultValue={localStamp(q.closes)} {...efield('closes')} /><FieldError id="qe-e-closes" error={editErrs.closes} /></label>
                {q.closes > 0 && q.closes <= Date.now() && <p className="cc-note" role="alert">The saved closing time has passed. Choose a new one before saving.</p>}
                <p><button disabled={busy}>Save settings</button>{' '}<button type="button" className="sec" onClick={() => setEditing(null)}>Cancel</button></p>
              </form>}
              <p className="qa-count">{preparedIds.length ? `${preparedIds.length} prepared questions · ${preparedApproved} academically approved` : `${q.pool} questions in the set`}</p>
              <details className="qa-paper"><summary>Review questions and answers ({preparedIds.length || q.pool})</summary><ol className="qa-questions">{(preparedIds.length && editable ? prepared : (q.poolIds || []).map((id:string)=>questions.find(x=>x.id===id)).filter(Boolean)).map((item:any)=><li key={item.id}><h4>{item.body.en.q}</h4><p className="cc-note">Week {item.week} · {item.type} · {item.review_status.replaceAll('_',' ')}</p><QuestionReview question={item}/>
                {editable && item.review_status==='under_review' && (canReview && item.created_by!==me ? <div className="qa-actions"><button disabled={busy} onClick={()=>void run({action:'review-question',id:item.id,approve:true},'Question approved. It remains in this assessment.')}>Approve question</button><button className="sec" disabled={busy} onClick={()=>void run({action:'review-question',id:item.id,approve:false},'Question returned to draft. Revise it in the question bank.')}>Return question</button></div> : <p className="cc-note">A different authorised reviewer must approve this question.</p>)}
                {editable && item.review_status==='draft' && <button disabled={busy} onClick={()=>void run({action:'submit-question',id:item.id},'Question sent for review.')}>Send question for review</button>}
              </li>)}</ol>{preparedIds.length>0 && prepared.length!==preparedIds.length && <p role="alert">Some prepared questions could not be loaded. Check the question bank before continuing.</p>}</details>
              <div className="qa-next"><h4>Next step</h4>
                {editable && preparedIds.length > 0 && !enough && <><p className="cc-note">{preparedApproved===preparedIds.length ? 'All questions are approved. Confirm this exact prepared set, then send the assessment for review.' : `Open the question set above to review the remaining questions. ${preparedApproved} of ${preparedIds.length} approved.`}</p>{preparedApproved===preparedIds.length && prepared.length===preparedIds.length && <button disabled={busy} onClick={()=>void run({action:'set-pool',quizId:q.id,questionIds:preparedIds},'Prepared question set confirmed. Send the assessment for review next.')}>Confirm prepared question set</button>}</>}
                {editable && !preparedIds.length && <details className="qa-picker"><summary>Build question set ({set.size} selected)</summary>
                  {weekly && <p className="cc-note">Week {q.week} quiz: only approved questions from weeks 1 to {q.week} are listed.{taken ? ` ${taken} already used by another week's quiz are hidden.` : ''}{later ? ` ${later} from later weeks are hidden.` : ''}</p>}
                  {!usable.length ? <p className="cc-note">There are no approved questions{q.tier ? ` for the ${q.tier} level` : ''}{weekly ? ` for week ${q.week} or earlier that another weekly quiz is not already using` : ''} yet. Questions must be approved by a different person first.</p> : <>
                    <p><button type="button" className="sec" onClick={() => setPick(p => ({...p, [q.id]: new Set(usable.map(a => a.id))}))}>Select all</button>{' '}<button type="button" className="sec" onClick={() => setPick(p => ({...p, [q.id]: new Set()}))}>Clear</button></p>
                    <div style={{maxHeight: 260, overflow: 'auto'}}>{usable.map(a => <label key={a.id} style={{display: 'flex', gap: 8, alignItems: 'flex-start', marginBottom: 6}}><input type="checkbox" checked={set.has(a.id)} onChange={e => setPick(p => { const s = new Set(chosen(q)); if (e.target.checked) s.add(a.id); else s.delete(a.id); return {...p, [q.id]: s}; })} /><span>W{a.week} · {a.type} · {snippet(a)}</span></label>)}</div>
                    <p>{set.size < q.pool_size ? <small>Choose at least {q.pool_size}; learners get {q.pool_size} drawn at random from your choice.</small> : <small>{set.size} chosen; each learner gets {q.pool_size} drawn at random.</small>}</p>
                    <button type="button" disabled={busy || set.size < q.pool_size} onClick={() => void run({action: 'set-pool', quizId: q.id, questionIds: [...set]}, 'Question pool saved.')}>Save questions</button></>}</details>}
                {q.state === 'draft' && enough && <button disabled={busy || !enough} title={enough ? undefined : 'Save at least ' + q.pool_size + ' questions first'} onClick={() => run({action: 'submit-quiz', quizId: q.id}, 'Sent for review.')}>Send for review</button>}
                {q.state === 'under_review' && (!canReview || mine ? <p className="cc-note">Waiting for a different authorised academic reviewer to approve this assessment.</p> : <button disabled={busy || !enough} onClick={() => run({action: 'approve-quiz', quizId: q.id}, 'Quiz approved.')}>Approve</button>)}
                {q.state === 'under_review' && canReview && !mine && <button type="button" className="sec" disabled={busy} onClick={() => { const reason = window.prompt('Send this quiz back to draft. Tell the author what to fix (at least 10 characters):'); if (reason === null) return; if (reason.trim().length < 10) { window.alert('Please give a reason of at least 10 characters.'); return; } void run({action: 'send-back-quiz', quizId: q.id, reason: reason.trim()}, 'Quiz sent back to draft. The author has been told why.'); }}>Send back with reason</button>}
                {q.state === 'under_review' && mine && <button type="button" className="sec" disabled={busy} onClick={() => { if (confirm('Withdraw this quiz from review and return it to draft?')) void run({action: 'withdraw-quiz', quizId: q.id}, 'Quiz withdrawn from review. It is a draft again.'); }}>Withdraw from review</button>}
                {q.state === 'approved' && <><p className="cc-note">Academic approval is complete. Publish this assessment to make it available for batch assignment.</p><button disabled={busy} onClick={() => run({action: 'publish-quiz', quizId: q.id}, 'Quiz published. Trainers can now assign it to their batches.')}>Publish for assignment</button></>}
 {q.state === 'draft' && editing !== q.id && <button type="button" className="sec" disabled={busy} onClick={() => { setEditErrs({}); setEditing(q.id); }}>Edit settings</button>}
                {q.state === 'published' && <><Link prefetch={false} className="qb-shortcut" href="/trainer/quizzes">Assign to batch →</Link><details className="qa-results"><summary>Results management</summary><ReleasePanel quizId={q.id} busy={busy} run={run} /><ResultsPanel quizId={q.id} /></details></>}
                {q.state !== 'archived' && <p><button type="button" className="sec" disabled={busy} onClick={() => { if (confirm(`Archive "${q.title}"? Past attempts and results are kept, but it can no longer be assigned or started.`)) void run({action: 'archive-quiz', quizId: q.id}, 'Quiz archived. Its attempts and results are kept.'); }}>Archive</button></p>}
                {q.state === 'archived' && <p className="cc-note">Archived. Past attempts and results are kept.</p>}
              </div>
            </article>);
        })}
      </div>}
    </>
  );
}
