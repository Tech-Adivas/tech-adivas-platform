'use client';
import {useEffect, useMemo, useState} from 'react';
import {track} from './track';
import {LeadForm} from './lead-form';
import {ArrowUpRight} from 'lucide-react';
import {courses as allCourses, levelLabel, durationLabel, courseById, type Subject} from '@/lib/taxonomy';
import {DURATIONS, GOALS, KNOWLEDGE, SKILLS, STAGES, studyNext, suggest, type Answers} from '@/lib/path-finder';

const EMPTY: Answers = {stage: 'college', interests: [], knowledge: 'new', duration: 'any', skills: [], goal: 'explore'};
/** Answers live in the page address (?stage=&i=&k=&d=&s=&g=), so a reload, the Back button or a shared link keeps them. Unknown values are ignored. */
function fromUrl(q: URLSearchParams): Answers {
  const pick = <T extends string>(v: string | null, ok: readonly {id: T}[], d: T) => (ok.some(o => o.id === v) ? v as T : d);
  const list = (v: string | null, ok: (x: string) => boolean) => (v ? v.split(',').filter(ok).slice(0, 12) : []);
  return {stage: pick(q.get('stage'), STAGES, EMPTY.stage), interests: list(q.get('i'), x => allCourses.some(c => c.subject === x)) as Answers['interests'], knowledge: pick(q.get('k'), KNOWLEDGE, EMPTY.knowledge),
    duration: pick(q.get('d'), DURATIONS, EMPTY.duration), skills: list(q.get('s'), x => SKILLS.some(s => s.id === x)), goal: pick(q.get('g'), GOALS, EMPTY.goal)};
}
const toUrl = (a: Answers) => { const p = new URLSearchParams(); if (a.stage !== EMPTY.stage) p.set('stage', a.stage); if (a.interests.length) p.set('i', a.interests.join(',')); if (a.knowledge !== EMPTY.knowledge) p.set('k', a.knowledge); if (a.duration !== 'any') p.set('d', a.duration); if (a.skills.length) p.set('s', a.skills.join(',')); if (a.goal !== EMPTY.goal) p.set('g', a.goal); return p.size ? '?' + p : location.pathname; };

export type Detail = {learn: string[]; build: string; before: string; assessed: string};

/** Explainable course suggestions. Pure client-side: answers never leave the browser. Every control is a real radio or checkbox. */
export function PathFinder({details, subjects}: {courses: string[]; details: Record<string, Detail>; subjects: {id: string; label: string}[]}) {
  const [a, setRaw] = useState<Answers>(EMPTY), [ready, setReady] = useState(false), [ask, setAsk] = useState(false);
  useEffect(() => { setRaw(fromUrl(new URLSearchParams(location.search))); setReady(true); const back = () => setRaw(fromUrl(new URLSearchParams(location.search))); window.addEventListener('popstate', back); return () => window.removeEventListener('popstate', back); }, []);
  const setA = (n: Answers) => { setRaw(n); history.replaceState(null, '', toUrl(n)); try { if (!sessionStorage.getItem('pf-start')) { sessionStorage.setItem('pf-start', '1'); track('path_start'); } } catch { /* optional */ } };
  const results = useMemo(() => suggest(allCourses, a, 3), [a]);
  // Count each suggested programme once per visit, after the visitor has told us something.
  useEffect(() => { if (!ready || !(a.interests.length || a.skills.length)) return; for (const r of results) { try { const k = 'pf-rec:' + r.course.id; if (sessionStorage.getItem(k)) continue; sessionStorage.setItem(k, '1'); } catch { /* optional */ } track('rec_view', r.course.id); } }, [results, ready, a.interests.length, a.skills.length]);
  const context = `Learning-path finder: ${STAGES.find(s => s.id === a.stage)?.label}; knowledge: ${KNOWLEDGE.find(k => k.id === a.knowledge)?.label}; time: ${DURATIONS.find(d => d.id === a.duration)?.label}${a.interests.length ? '; interests: ' + a.interests.join(', ') : ''}. Suggested: ${results.map(r => r.course.title).join('; ') || 'none'}.`;
  // One anonymous count per visit, once the visitor has actually told us something (an interest or a skill) and suggestions are showing.
  useEffect(() => { if (results.length && (a.interests.length || a.skills.length)) { try { if (sessionStorage.getItem('pf-counted')) return; sessionStorage.setItem('pf-counted', '1'); } catch { /* counting is optional */ } track('path_done'); } }, [results.length, a.interests.length, a.skills.length]);
  const toggle = <K extends 'interests' | 'skills'>(k: K, v: string) => setA({...a, [k]: (a[k] as string[]).includes(v) ? (a[k] as string[]).filter(x => x !== v) : [...(a[k] as string[]), v]} as Answers);
  const radio = (name: string, opts: {id: string; label: string; hint?: string}[], value: string, set: (v: string) => void) => (
    <div className="pt-opts" role="radiogroup" aria-label={name}>{opts.map(o => <label key={o.id} className={value === o.id ? 'on' : ''}><input type="radio" name={name} checked={value === o.id} onChange={() => set(o.id)} /><span>{o.label}{o.hint && <small>{o.hint}</small>}</span></label>)}</div>
  );
  return (
    <div className="pt">
      <form className="pt-form" onSubmit={e => e.preventDefault()} aria-label="Your answers">
        <fieldset><legend>1. I am a</legend>{radio('stage', STAGES, a.stage, v => setA({...a, stage: v as Answers['stage']}))}</fieldset>
        <fieldset><legend>2. I am interested in <small>(pick any)</small></legend>
          <div className="pt-opts">{subjects.map(s => <label key={s.id} className={a.interests.includes(s.id as Subject) ? 'on' : ''}><input type="checkbox" checked={a.interests.includes(s.id as Subject)} onChange={() => toggle('interests', s.id)} /><span>{s.label}</span></label>)}</div></fieldset>
        <fieldset><legend>3. My knowledge of it today</legend>{radio('knowledge', KNOWLEDGE, a.knowledge, v => setA({...a, knowledge: v as Answers['knowledge']}))}</fieldset>
        <fieldset><legend>4. How long can I study for? <small>(the whole course)</small></legend>{radio('duration', DURATIONS, a.duration, v => setA({...a, duration: v as Answers['duration']}))}</fieldset>
        <fieldset><legend>5. Skills I want to practise <small>(optional)</small></legend>
          <div className="pt-opts">{SKILLS.map(s => <label key={s.id} className={a.skills.includes(s.id) ? 'on' : ''}><input type="checkbox" checked={a.skills.includes(s.id)} onChange={() => toggle('skills', s.id)} /><span>{s.label}</span></label>)}</div></fieldset>
        <fieldset><legend>6. What I hope to do next <small>(optional)</small></legend>{radio('goal', GOALS, a.goal, v => setA({...a, goal: v as Answers['goal']}))}</fieldset>
        <button type="button" className="pt-reset" onClick={() => setA(EMPTY)}>Clear my answers</button>
      </form>
      <section className="pt-out" aria-labelledby="pt-h" aria-live="polite">
        <h2 id="pt-h">{results.length ? `${results.length} programme${results.length === 1 ? '' : 's'} to explore` : 'No match yet'}</h2>
        {!results.length && <p>Try fewer filters: fewer interests or skills. You can also <a href="/school/contact?interest=Course%20guidance">talk to a counsellor</a>.</p>}
        <ol className="pt-list">
          {results.map(({course: c, reasons}) => { const d = details[c.id], next = studyNext(c); return (
            <li key={c.id} className="pt-card">
              <header><h3><a href={'/school/courses/' + c.id}>{c.title}</a></h3><p className="pt-meta">{levelLabel(c.level)} · {c.weeks <= 1 ? durationLabel(c.weeks) : `${durationLabel(c.weeks)} · ${c.hours} hours`}</p></header>
              <p className="pt-why-h">Why this was suggested</p><ul>{reasons.map(r => <li key={r}>{r}</li>)}</ul>
              <details><summary>What you will learn, build and need</summary>
                <dl>
                  {d?.learn?.length ? <><dt>What will I learn?</dt><dd><ul>{d.learn.map(x => <li key={x}>{x}</li>)}</ul></dd></> : null}
                  {d?.build ? <><dt>What will I build?</dt><dd>{d.build}</dd></> : null}
                  {d?.before ? <><dt>What should I know before joining?</dt><dd>{d.before}</dd></> : null}
                  <dt>What can I study next?</dt><dd>{next.length ? next.map((n, i) => <span key={n.id}>{i ? ', ' : ''}<a href={'/school/courses/' + n.id}>{courseById(n.id)!.title}</a></span>) : 'This is the highest level in its subject for now.'}</dd>
                  {d?.assessed ? <><dt>How will I be assessed?</dt><dd>{d.assessed}. These weights are suggested and still under academic review.</dd></> : null}
                </dl>
              </details>
              <a className="pt-go" href={'/school/courses/' + c.id}>View course <ArrowUpRight size={16} aria-hidden="true" /></a>
            </li>); })}
        </ol>
        <p className="pt-fine">These are suggestions from simple, stated rules based on your answers. They are not an aptitude test, not a decision and not a promise of any result. Curriculum details are drafts under academic review.</p>
        {results.length > 0 && (ask ? <div className="pt-ask"><LeadForm entry="path-finder" context={context} courseId={results[0].course.id} courseTitle={results[0].course.title} requestType="counselling" heading={a.stage === 'school' ? 'Parent or guardian: ask a counsellor about these suggestions' : 'Ask a counsellor about these suggestions'} /></div>
          : <button type="button" className="pt-askbtn" onClick={() => setAsk(true)}>Ask a counsellor about these suggestions <ArrowUpRight size={14} aria-hidden="true" /></button>)}
      </section>
    </div>
  );
}
