'use client';
import {useEffect, useMemo, useState} from 'react';
import {track} from './track';
import {ArrowUpRight} from 'lucide-react';
import {courses as allCourses, levelLabel, durationLabel, courseById, type Subject} from '@/lib/taxonomy';
import {GOALS, KNOWLEDGE, SKILLS, STAGES, studyNext, suggest, type Answers} from '@/lib/path-finder';

export type Detail = {learn: string[]; build: string; before: string; assessed: string};

/** Explainable course suggestions. Pure client-side: answers never leave the browser. Every control is a real radio or checkbox. */
export function PathFinder({details, subjects}: {courses: string[]; details: Record<string, Detail>; subjects: {id: string; label: string}[]}) {
  const [a, setA] = useState<Answers>({stage: 'college', interests: [], knowledge: 'new', duration: 'any', skills: [], goal: 'explore'});
  const results = useMemo(() => suggest(allCourses, a, 4), [a]);
  // One anonymous count per visit, once the visitor has actually told us something (an interest or a skill) and suggestions are showing.
  useEffect(() => { if (results.length && (a.interests.length || a.skills.length)) { try { if (sessionStorage.getItem('pf-counted')) return; sessionStorage.setItem('pf-counted', '1'); } catch { /* counting is optional */ } track('path_done'); } }, [results.length, a.interests.length, a.skills.length]);
  const toggle = <K extends 'interests' | 'skills'>(k: K, v: string) => setA(s => ({...s, [k]: (s[k] as string[]).includes(v) ? (s[k] as string[]).filter(x => x !== v) : [...(s[k] as string[]), v]} as Answers));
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
        <fieldset><legend>4. Skills I want to practise <small>(optional)</small></legend>
          <div className="pt-opts">{SKILLS.map(s => <label key={s.id} className={a.skills.includes(s.id) ? 'on' : ''}><input type="checkbox" checked={a.skills.includes(s.id)} onChange={() => toggle('skills', s.id)} /><span>{s.label}</span></label>)}</div></fieldset>
        <fieldset><legend>5. What I hope to do next <small>(optional)</small></legend>{radio('goal', GOALS, a.goal, v => setA({...a, goal: v as Answers['goal']}))}</fieldset>
        <button type="button" className="pt-reset" onClick={() => setA({stage: 'college', interests: [], knowledge: 'new', duration: 'any', skills: [], goal: 'explore'})}>Clear my answers</button>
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
        <p className="pt-fine">These are suggestions based on your answers. They are not a decision and not a promise of any result. Curriculum details are drafts under academic review. <a href="/school/contact?interest=Course%20guidance">Talk to a counsellor <ArrowUpRight size={14} aria-hidden="true" /></a></p>
      </section>
    </div>
  );
}
