'use client';
import {useState} from 'react';
import {useLoad} from './portal-kit';
import {Card, Chip, Empty, type Tone} from './ds';
import {Diagram} from './diagram';
import {api} from './portal-kit';

/**
 * The learner's view of a course with full lessons, labs and weighted assessment (for example Data Analytics & Power BI). Everything on this page comes from the
 * course API: content that is published, the lessons whose week has opened, the learner's own lesson progress, lab submissions and certificate standing.
 */
type Any = any;
const mins = (n: number) => (n >= 60 ? `${Math.floor(n / 60)} h${n % 60 ? ' ' + (n % 60) + ' min' : ''}` : `${n} min`);
const workTone: Record<string, Tone> = {not_started: 'neutral', awaiting_review: 'info', needs_resubmission: 'warn', accepted: 'ok', closed: 'danger'};
const workLabel: Record<string, string> = {not_started: 'Not started', awaiting_review: 'With your trainer', needs_resubmission: 'Revise and resubmit', accepted: 'Accepted', closed: 'No attempts left'};

function Code({e}: {e: Any}) {
  return (
    <figure className="cl-code">
      <figcaption><Chip>{String(e.lang).toUpperCase()}</Chip> {e.title}</figcaption>
      <pre tabIndex={0}><code>{e.code}</code></pre>
      {e.note && <p className="cl-note">{e.note}</p>}
      {e.expected && <><p className="cl-exp-h">Expected result</p><pre className="cl-expected" tabIndex={0}><code>{e.expected}</code></pre></>}
    </figure>
  );
}

/** The self-check: the learner writes an answer to each question, submits them (stored on the server), and only then sees the model answers and can mark the lesson complete. */
function SelfCheck({l, courseId, saved, onSaved}: {l: Any; courseId: string; saved: string[] | null; onSaved: (a: string[]) => void}) {
  const [ans, setAns] = useState<string[]>(() => l.selfCheck.map((_: Any, i: number) => saved?.[i] ?? '')), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const ready = ans.every(x => x.trim());
  const submit = async (e: React.FormEvent) => { e.preventDefault(); if (!ready || busy) return; setBusy(true); setErr(''); try { await api('/api/learn', {action: 'self-check', courseId, lessonId: l.id, answers: ans}); onSaved(ans.map(x => x.trim())); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); } };
  return (
    <form onSubmit={submit} className="cl-selfform">
      <h4>Check yourself</h4>
      <p className="cl-note">Write your own answer to each question, then check. Right or wrong does not matter here; it is for you to see how well you understood.</p>
      {l.selfCheck.map((s: Any, i: number) => <div key={s.q} className="cl-self">
        <label>{s.q}<textarea rows={2} maxLength={1000} value={ans[i]} onChange={e => setAns(a => a.map((x, j) => j === i ? e.target.value : x))} /></label>
        {saved && <details><summary>Model answer</summary><p>{s.a}</p></details>}
      </div>)}
      {err && <p className="st-msg err" role="alert">{err}</p>}
      <button type="submit" disabled={!ready || busy}>{busy ? 'Saving…' : saved ? 'Update my answers' : 'Check my answers'}</button>
      {!ready && <small className="cl-note"> Answer every question to continue.</small>}
    </form>
  );
}

function LessonBody({l, courseId, saved, onSaved, done, busy, onDone}: {l: Any; courseId: string; saved: string[] | null; onSaved: (a: string[]) => void; done: boolean; busy: boolean; onDone: () => void}) {
  const needsCheck = !!l.selfCheck?.length, blocked = needsCheck && !saved;
  return (
    <article className="cl-lesson">
      <p className="cl-meta"><Chip tone={l.kind === 'lab' ? 'brand' : 'info'}>{l.kind === 'lab' ? 'Practical' : 'Theory'}</Chip> {mins(l.minutes)} guided{l.lab && <> · part of <a href={`#lab-${l.lab}`}>{l.lab}</a></>}</p>
      <p className="cl-lead">{l.description}</p>
      <h4>You will be able to</h4><ul>{l.objectives.map((o: string) => <li key={o}>{o}</li>)}</ul>
      <h4>The idea</h4>{String(l.explain).split(/\n\n+/).map((p: string, i: number) => <p key={i}>{p}</p>)}
      {l.diagram && <Diagram d={l.diagram} />}
      {l.topics.map((t: Any) => <div key={t.title}><h4>{t.title}</h4><ul>{t.points.map((p: string) => <li key={p}>{p}</li>)}</ul></div>)}
      <h4>In the business</h4><p>{l.realWorld}</p>
      <h4>Step by step</h4><ol>{l.steps.map((s: string) => <li key={s}>{s}</li>)}</ol>
      {l.examples.map((e: Any) => <Code key={e.title} e={e} />)}
      <div className="cc-worked"><p><strong>Worked problem.</strong> {l.worked.problem}</p><p><strong>Solution.</strong> {l.worked.solution}</p></div>
      <h4>Common mistakes</h4><ul>{l.mistakes.map((m: string) => <li key={m}>{m}</li>)}</ul>
      <h4>Troubleshooting</h4><dl className="cl-trouble">{l.troubleshooting.map((t: Any) => <div key={t.problem}><dt>{t.problem}</dt><dd>{t.fix}</dd></div>)}</dl>
      <h4>Practice</h4><ol>{l.practice.map((p: string) => <li key={p}>{p}</li>)}</ol>
      <h4>Key takeaways</h4><ul>{l.takeaways.map((t: string) => <li key={t}>{t}</li>)}</ul>
      {needsCheck && <SelfCheck l={l} courseId={courseId} saved={saved} onSaved={onSaved} />}
      <div className="cl-done"><p><strong>To complete this lesson:</strong> {l.completion}</p>
        {done ? <Chip tone="ok">Lesson complete</Chip> : <><button type="button" disabled={busy || blocked} aria-describedby={blocked ? `why-${l.id}` : undefined} onClick={onDone}>{busy ? 'Saving…' : 'Mark this lesson complete'}</button>{blocked && <small id={`why-${l.id}`} className="cl-note"> Answer the “Check yourself” questions above first.</small>}</>}</div>
    </article>
  );
}

/** One lesson in the list. The lesson body is requested only when it is opened (the full course is large). */
function LessonItem({o, courseId, done, busy, onDone}: {o: Any; courseId: string; done: boolean; busy: boolean; onDone: () => void}) {
  const [shown, setShown] = useState(false);
  return (
    <details className="cl-item" onToggle={e => { if ((e.currentTarget as HTMLDetailsElement).open) setShown(true); }}>
      <summary><i className={done ? 'cl-tick on' : 'cl-tick'} aria-hidden="true">{done ? '✓' : '○'}</i> {o.id.split('-')[1]} · {o.title} <small>{mins(o.minutes)} · {o.kind === 'lab' ? 'practical' : 'theory'}{done ? ' · complete' : ''}</small></summary>
      {shown && <LessonLoader courseId={courseId} lessonId={o.id} done={done} busy={busy} onDone={onDone} />}
    </details>
  );
}
function LessonWithCheck({data, courseId, done, busy, onDone}: {data: Any; courseId: string; done: boolean; busy: boolean; onDone: () => void}) {
  const [saved, setSaved] = useState<string[] | null>(data.selfCheckAnswers ?? null);
  return <LessonBody l={data.lesson} courseId={courseId} saved={saved} onSaved={setSaved} done={done} busy={busy} onDone={onDone} />;
}
function LessonLoader({courseId, lessonId, done, busy, onDone}: {courseId: string; lessonId: string; done: boolean; busy: boolean; onDone: () => void}) {
  const {data, state, error} = useLoad<Any>(`/api/learn?op=lesson&id=${encodeURIComponent(courseId)}&lesson=${encodeURIComponent(lessonId)}`);
  if (state !== 'ok' && state !== 'loading') return <p className="st-msg err" role="alert">{error || 'We could not load this lesson. Please try again.'}</p>;
  if (!data) return <p className="cl-note" role="status">Loading the lesson…</p>;
  return <LessonWithCheck data={data} courseId={courseId} done={done} busy={busy} onDone={onDone} />;
}

function LabCard({l}: {l: Any}) {
  const w = l.work;
  return (
    <Card className="cl-lab"><div id={`lab-${l.code}`} />
      <p className="ds-eyebrow">{l.code} · {l.kind === 'assessment' ? 'Assessment' : 'Practical lab'} · {l.difficulty} · about {mins(l.minutes)} · week {l.week}</p>
      <h3>{l.title}</h3><p>{l.objective}</p>
      <p className="cl-note">Guided practice: no written submission is required. Open your quiz workspace for assessments.</p>
      <details><summary>Open the lab sheet</summary>
        <h4>Scenario</h4><p>{l.scenario}</p>
        <h4>Before you start</h4><ul>{l.prerequisites.map((p: string) => <li key={p}>{p}</li>)}</ul>
        <h4>Software</h4><ul>{l.software.map((s: Any) => <li key={s.name}><strong>{s.name}.</strong> {s.note}</li>)}</ul>
        {!!l.datasets.length && <><h4>Datasets</h4><ul>{l.datasets.map((id: string) => <li key={id}><code>{id}</code></li>)}</ul>
          {w?.exerciseFiles?.length ? <p>Download: {w.exerciseFiles.map((x: Any, i: number) => <span key={x.id}>{i ? ', ' : ''}<a href={'/api/files?id=' + x.id} download>{x.name}</a></span>)}</p> : <p className="cl-note">Use the datasets provided with your course.</p>}</>}
        <h4>Steps</h4><ol className="cl-steps">{l.steps.map((s: Any) => <li key={s.title}><strong>{s.title}.</strong> {s.detail}</li>)}</ol>
        <h4>Expected output</h4><p>{l.expectedOutput}</p>
        <h4>Check your work</h4><ul>{l.verification.map((v: string) => <li key={v}>{v}</li>)}</ul>
        <h4>If something goes wrong</h4><dl className="cl-trouble">{l.commonProblems.map((c: Any) => <div key={c.problem}><dt>{c.problem}</dt><dd>{c.fix}</dd></div>)}</dl>
      </details>
    </Card>
  );
}

export function CourseLearning({d, id, reload, say}: {d: Any; id: string; reload: () => void; say: (t: 'ok' | 'err', m: string) => void}) {
  const [busy, setBusy] = useState(''), done = new Set<string>(d.lessonsDone), open = new Set<string>(d.outline.filter((l: Any) => l.week <= d.progress.currentWeek).map((l: Any) => l.id));
  const mark = async (lessonId: string) => { setBusy(lessonId); try { await api('/api/learn', {action: 'mark-lesson', courseId: id, lessonId}); reload(); } catch (e) { say('err', (e as Error).message); } finally { setBusy(''); } };
  const markWeek = async (week: number) => { try { await api('/api/learn', {action: 'mark-week', courseId: id, week}); say('ok', `Week ${week} marked complete.`); reload(); } catch (e) { say('err', (e as Error).message); } };
  const m = d.meta, total = d.outline.length, doneN = d.outline.filter((l: Any) => done.has(l.id)).length;
  const cert = d.certification, el = cert?.eligibility;
  return (
    <>
      <nav className="cc-nav" aria-label="On this page"><a href="#overview">Overview</a><a href="#curriculum">Curriculum</a><a href="#lessons">Lessons</a><a href="#labs">Labs</a><a href="#assessments">Assessments</a><a href="#project">Project</a><a href="#certification">Certification</a></nav>

      <section id="overview" className="cl-sec" aria-labelledby="ov-h"><h2 id="ov-h">Course overview</h2>
        <p className="cl-lead"><strong>{m.subtitle}.</strong> {m.description}</p>
        <dl className="cc-glance">
          <div><dt>Code</dt><dd>{m.code}</dd></div><div><dt>Level</dt><dd>{m.level}</dd></div><div><dt>Category</dt><dd>{m.category}</dd></div>
          <div><dt>Guided hours</dt><dd>{m.guidedHours} hours: {m.theoryHours} theory, {m.practicalHours} practical</dd></div>
          <div><dt>Delivery</dt><dd>{m.delivery}</dd></div>
          <div><dt>Your progress</dt><dd>{doneN} of {total} lessons complete · {d.progress.weeksDone} of {d.progress.weeks} weeks</dd></div>
        </dl>
        {m.accessNote && <p className="cc-note">{m.accessNote}</p>}
        <h3>What you will be able to do</h3><ul className="cc-outcomes">{d.outcomes.map((o: Any) => <li key={o.id}>{o.text}</li>)}</ul>
      </section>

      <section id="curriculum" className="cl-sec" aria-labelledby="cu-h"><h2 id="cu-h">Curriculum</h2>
        <div className="cc-table-wrap"><table className="cc-overview"><thead><tr><th scope="col">Module</th><th scope="col">Hours</th><th scope="col">Theory / practical</th><th scope="col">What it builds</th></tr></thead><tbody>
          {d.modules.map((x: Any) => <tr key={x.id}><th scope="row">{x.id} · {x.title}</th><td>{x.hours}</td><td>{x.theory} / {x.practical}</td><td>{x.objective}</td></tr>)}</tbody></table></div>
        <h3>Week by week</h3>
        {d.weeks.map((w: Any) => (
          <details key={w.n} className="cc-mod" open={w.open && !w.done && w.n === d.progress.nextWeek}>
            <summary>Week {w.n}: {w.title} <span>{w.done ? 'Completed' : w.open ? 'Open' : 'Opens later'}{w.hours ? ` · ${w.hours} h` : ''}</span></summary>
            {w.open && w.lab ? <article className="cc-week"><dl>
              <div><dt>Covers</dt><dd><ul>{w.theory.map((t: string) => <li key={t}>{t}</li>)}</ul></dd></div>
              <div><dt>Practical</dt><dd>{w.lab}</dd></div>{w.homework && <div><dt>Homework</dt><dd>{w.homework}</dd></div>}
              <div><dt>Deliverable</dt><dd>{w.deliverable}</dd></div><div><dt>Checkpoint</dt><dd>{w.checkpoint}</dd></div></dl>
              {!w.done && <button type="button" onClick={() => markWeek(w.n)}>I have finished week {w.n}</button>}</article>
              : <p>This week opens as the course schedule reaches it.</p>}
          </details>))}
      </section>

      <section id="lessons" className="cl-sec" aria-labelledby="le-h"><h2 id="le-h">Lessons</h2>
        <p>{doneN} of {total} lessons complete. A week can be marked finished once all of its lessons are complete.</p>
        {d.modules.map((x: Any) => {
          const ls = d.outline.filter((l: Any) => l.module === x.id), n = ls.filter((l: Any) => done.has(l.id)).length;
          return (
            <details key={x.id} className="cc-mod"><summary>{x.id} · {x.title} <span>{n} of {ls.length} complete</span></summary>
              {ls.map((o: Any) => {
                return open.has(o.id)
                  ? <LessonItem key={o.id} o={o} courseId={id} done={done.has(o.id)} busy={busy === o.id} onDone={() => mark(o.id)} />
                  : <p key={o.id} className="cl-locked"><span aria-hidden="true">🔒</span> {o.id.split('-')[1]} · {o.title} <small>opens in week {o.week}</small></p>;
              })}
            </details>);
        })}
      </section>

      <section id="labs" className="cl-sec" aria-labelledby="lb-h"><h2 id="lb-h">Labs</h2>
        <p>Labs are guided practice. Follow the steps, use the course datasets and check your results. Assessment happens through quizzes.</p>
        {d.labs.filter((l: Any) => l.kind !== 'assessment').length ? d.labs.filter((l: Any) => l.kind !== 'assessment').map((l: Any) => <LabCard key={l.code} l={l} />) : <Empty title="No lab has opened yet" text="Labs appear here as their weeks open." />}
      </section>

      <section id="assessments" className="cl-sec" aria-labelledby="as-h"><h2 id="as-h">Assessments</h2>
        <p>Complete the published quizzes for your course. Each quiz uses its configured pass mark and result-release policy.</p><p><a href="/learn/quiz">Open quiz assessments →</a></p>
      </section>

      {d.project && <section id="project" className="cl-sec" aria-labelledby="pr-h"><h2 id="pr-h">Portfolio project</h2>
        <h3>{d.project.title}</h3><p>{d.project.problem}</p><h4>Tasks</h4><ol>{d.project.tasks.map((t: string) => <li key={t}>{t}</li>)}</ol>
        <p><strong>Starting point.</strong> {d.project.sampleInput}</p><p><strong>Expected result.</strong> {d.project.expectedOutput}</p>
        <h4>How it is graded</h4><table className="cc-rubric"><tbody>{d.project.rubric.map((r: Any) => <tr key={r.criterion}><td>{r.criterion}</td><td>{r.weight}%</td></tr>)}</tbody></table></section>}

      {cert && <section id="certification" className="cl-sec" aria-labelledby="ce-h"><h2 id="ce-h">Certification</h2>
        <p>{cert.note}</p>
        {el && <Card title="Where you stand now">
          <p><Chip tone={el.eligible ? 'ok' : 'warn'}>{el.eligible ? 'Eligible: ask your institute to issue your certificate' : 'Not yet eligible'}</Chip></p>
          <ul className="cl-checks">{el.checks.map((c: Any) => <li key={c.name}><i className={c.ok ? 'cl-tick on' : 'cl-tick'} aria-hidden="true">{c.ok ? '✓' : '○'}</i> <strong>{c.name}.</strong> {c.detail}</li>)}</ul>
        </Card>}
      </section>}
    </>
  );
}
