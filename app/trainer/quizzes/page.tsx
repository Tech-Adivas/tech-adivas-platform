'use client';
import Link from 'next/link';
import {BatchAssignmentForm} from './batch-assignment-form';
import {useRef, useState} from 'react';
import {ResultsPanel} from '../../admin/questions/results-panel';
import {Gate, Msg, api, useLoad} from '@/app/portal-kit';
import {PageHeader} from '@/app/ds';
import {AssessmentTabs} from '@/app/assessment-tabs';

const when = (t: number) => t ? new Date(t).toLocaleString('en-IN', {dateStyle: 'medium', timeStyle: 'short'}) : '';
const stamp = (v: FormDataEntryValue | null) => v ? new Date(String(v)).getTime() : 0;

export default function TrainerQuizzes() {
  const data = useLoad<any>('/api/quiz?op=assignments');
  const assigning = useRef(false);
  const [busy,setBusy] = useState(false);
  const [resultsFor, setResultsFor] = useState('');
  const [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null);
  const run = async (body: unknown, ok: string, endpoint = '/api/quiz') => { if(assigning.current)return;assigning.current=true;setBusy(true);try { await api(endpoint, body); setMsg({t: 'ok', m: ok}); data.reload(); } catch (e) { setMsg({t: 'err', m: (e as Error).message}); data.reload(); } finally {assigning.current=false;setBusy(false);} };
  const batches: any[] = data.data?.batches || [], quizzes: any[] = data.data?.quizzes || [];

  return (
    <>      <main id="main" className="st">
        <PageHeader eyebrow="Assessments" title="Assign to batches" />
        <AssessmentTabs current="assign" />
        <p className="cc-note">Assign published quizzes to your batches. Academic approval and publication happen before batch assignment.</p>
        <Msg m={msg} />
        <Gate state={data.state} error={data.error} who="staff">{data.data && (batches.length ? batches.map(b => {
          const courseQuizzes = quizzes.filter(q => q.course_id === b.course_id);
          const options = courseQuizzes.filter(q => b.availableQuizIds?.includes(q.id));
          return (
            <section key={b.id} className="db-hero">
              <h2>{b.code} <small>· {b.course_title} · {b.members} learner{b.members === 1 ? '' : 's'}</small></h2>
              {b.assignments.length ? <div className="st-wrap"><table><thead><tr><th scope="col">Quiz</th><th scope="col">Opens</th><th scope="col">Closes</th><th scope="col">Gate</th><th scope="col">Submitted</th><th scope="col" /></tr></thead><tbody>
                {b.assignments.map((a: any) => <tr key={a.id}>
                  <td>{a.title}{a.status === 'cancelled' && <small> · cancelled</small>}</td>
                  <td>{when(a.opens) || 'Now'}</td><td>{when(a.closes) || 'No end'}</td>
                  <td>{a.after_week ? `After week ${a.after_week}` : 'None'}</td>
                  <td>{a.submitted}{a.unreleased ? <small> · {a.unreleased} not released</small> : ''}</td>
                  <td><button type="button" className="sec" onClick={() => setResultsFor(resultsFor === a.quiz_id ? '' : a.quiz_id)}>{resultsFor === a.quiz_id ? 'Hide results' : 'Results'}</button> {a.status === 'active' && <>
                    {!!a.unreleased && <button onClick={() => { if (confirm(`Release results for ${b.code}?\n\n${a.unreleased} submitted attempt${a.unreleased === 1 ? '' : 's'} will become visible to the learners of this batch only. You can undo it.`)) void run({action: 'release', quizId: a.quiz_id, assignmentId: a.id}, 'Results released to the learners.'); }}>Release results</button>} {a.submitted - a.unreleased > 0 && <button className="sec" onClick={() => { if (confirm(`Undo the release for ${b.code}? ${a.submitted - a.unreleased} attempt(s) will be hidden again (results that show by the quiz's own settings stay visible).`)) void run({action: 'unrelease', quizId: a.quiz_id, assignmentId: a.id}, 'Release undone.'); }}>Undo release</button>} {!!a.closes && <button className="sec" onClick={() => { const v = window.prompt(`Extend the deadline for ${a.title}. Current close: ${when(a.closes)}.\nEnter a LATER date and time as YYYY-MM-DD HH:MM:`); if (!v) return; const t = new Date(v.replace(' ', 'T')).getTime(); if (!Number.isFinite(t)) { setMsg({t: 'err', m: 'That is not a valid date and time. Use YYYY-MM-DD HH:MM.'}); return; } void run({action: 'extend-assignment', assignmentId: a.id, closes: t}, 'Deadline extended. Learners have been told the new date.'); }}>Extend deadline</button>} <button onClick={() => { if (confirm('Cancel this assignment? Learners will no longer see the quiz. Results already submitted are kept.')) void run({action: 'cancel-assignment', assignmentId: a.id}, 'Assignment cancelled.','/api/quiz'); }}>Cancel</button></>}</td></tr>)}</tbody></table></div>
                : <p>Nothing is assigned to this batch yet.</p>}
              {resultsFor && b.assignments.some((a: any) => a.quiz_id === resultsFor) && <ResultsPanel quizId={resultsFor} />}
              {options.length ? <BatchAssignmentForm key={b.id+options.map(q=>(q.source||'quiz')+q.id).join(',')} batch={b} options={options} busy={busy} run={run}/>
                : <p className="cc-note" role="status">{courseQuizzes.length ? 'All published assessments for this course are already assigned to this batch. No further assignment is needed.' : `There is no published assessment for ${b.course_title} yet. Ask the academic head to publish one.`}</p>}
            </section>);
        }) : <p className="cc-note" role="status">You have no active batches yet. An administrator assigns you to a course and a batch (Administration, then Assignments and Batches).</p>)}</Gate>
        {data.data?.canAuthor && <p className="cc-note">As academic staff you can also write and publish quizzes under <Link prefetch={false} href="/admin/questions">Assessments → Questions</Link>.</p>}
      </main>
    </>
  );
}
