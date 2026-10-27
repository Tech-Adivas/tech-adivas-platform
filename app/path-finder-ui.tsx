'use client';
import {useEffect, useRef, useState} from 'react';
import {ArrowUpRight, Check, Sparkles, Code2, BarChart3, Cloud} from 'lucide-react';
import {levelLabel, durationLabel, levels} from '@/lib/taxonomy';
import {INTERESTS, KNOWLEDGE, STAGES, findCourses, type Answers, type Interest} from '@/lib/path-finder';
import type {FinderCourse} from '@/lib/path-finder';
import {WhatsAppCta} from './whatsapp-cta';
import {track} from './track';
import './styles/ui.css';

const ICONS: Record<string, typeof Sparkles> = {ai: Sparkles, fullstack: Code2, data: BarChart3, cloud: Cloud};
const STEPS = ['Choose a skill', 'Your pathway', 'Get your plan'];
const rank = (l: string) => levels.findIndex(x => x.id === l);
type Option = {id: string; label: string};
const group = (name: string, legend: string, opts: Option[], value: string | null, set: (v: string) => void) => (
  <fieldset className="ui-fieldset"><legend>{legend}</legend>
    <div className="ui-pills" role="radiogroup" aria-label={legend}>{opts.map(o => <label key={o.id} className={value === o.id ? 'on' : ''}><input type="radio" name={name} checked={value === o.id} onChange={() => set(o.id)} /><span>{o.label}</span></label>)}</div>
  </fieldset>
);

/**
 * "Find my course" on the UI stylesheet: pick a skill (optionally refine) and get a plan with a recommended course and matching programmes.
 * Runs in the browser: no sign-in, no typed text, nothing sent but counts of the choices (lib/cro-events.ts). Guidance, not a career prediction.
 */
export function PathFinderUi({courses, name = 'pf'}: {courses: FinderCourse[]; name?: string}) {
  const [a, setA] = useState<Partial<Answers>>({});
  const started = useRef(false), completed = useRef(false), viewed = useRef('');
  const results = a.interest ? findCourses(courses, a as Answers) : [];
  const top = results[0]?.course, interest = INTERESTS.find(i => i.id === a.interest);
  const step = !a.interest ? 0 : top ? 2 : 1;
  const sequence = [...results].sort((x, y) => rank(x.course.level) - rank(y.course.level)).map(r => r.course);
  const pick = (v: Interest) => {
    if (!started.current) { started.current = true; track('learning_path_started'); }
    track('course_interest_selected', v); setA({...a, interest: v});
    if (!completed.current) { completed.current = true; track('learning_path_completed'); }
  };
  useEffect(() => { if (top && viewed.current !== a.interest) { viewed.current = a.interest!; track('finder_result_view'); } }, [top, a.interest]);
  return <div className="ui-finder">
    <ol className="ui-progress" aria-label="Progress">{STEPS.map((t, i) => <li key={t} className={i < step ? 'done' : i === step ? 'now' : ''} aria-current={i === step ? 'step' : undefined}><b>{i < step ? <Check size={14} aria-hidden="true" /> : i + 1}</b><span>{t}</span></li>)}</ol>
    <div className="ui-finder__grid">
      <form onSubmit={e => e.preventDefault()} aria-label="Your answers">
        <fieldset className="ui-fieldset"><legend>Which technology skill could open your next opportunity?</legend>
          <div className="ui-opts" role="radiogroup" aria-label="Technology skill">{INTERESTS.map(o => { const Icon = ICONS[o.id] ?? Sparkles, on = a.interest === o.id; return (
            <label key={o.id} className={'ui-choice' + (on ? ' on' : '')}><input type="radio" name={name + '-interest'} checked={on} onChange={() => pick(o.id)} /><Icon size={20} aria-hidden="true" /><span>{o.label}</span>{on && <Check size={18} aria-hidden="true" className="tick" />}</label>); })}</div>
        </fieldset>
        {a.interest && <details className="ui-refine"><summary>Refine (optional)</summary>
          {group(name + '-stage', 'I am a', STAGES, a.stage ?? null, v => setA({...a, stage: v as Answers['stage']}))}
          {group(name + '-knowledge', 'My knowledge of it today', KNOWLEDGE, a.knowledge ?? null, v => setA({...a, knowledge: v as Answers['knowledge']}))}
        </details>}
      </form>
      <section className="ui-panel ui-plan" aria-live="polite" aria-label="Your learning plan">
        {!a.interest && <><h2>What you will get</h2><p className="ui-hint">A pathway, a recommended course, skills, a practical project and the months it takes. Nothing is saved.</p></>}
        {a.interest && !top && <p>No course matches these answers yet. <a href="/school/courses">See all courses</a> or <a href="/school/contact?interest=Course%20guidance">talk to a counsellor</a>.</p>}
        {top && interest && <>
          <p className="ui-eyebrow">Your learning plan</p>
          <p className="ui-hint ui-flush">Pathway: {interest.label}</p>
          <h2><a href={'/school/courses/' + top.id}>{top.title}</a></h2>
          <p className="ui-hint ui-flush">Recommended course · Entry level: {levelLabel(top.level)} · {durationLabel(top.weeks)}</p>
          <p>{top.outcome}</p>
          {!!top.skills?.length && <><h3>Skills you could develop</h3><ul className="ui-tags">{top.skills.map(s => <li key={s}>{s}</li>)}</ul></>}
          {top.project && <><h3>Example practical project</h3><p>{top.project}</p></>}
          {results.length > 1 && <><h3>Matching programmes</h3><ol className="ui-order">{results.map(({course: c}) => <li key={c.id} className={c.id === top.id ? 'on' : ''}><a href={'/school/courses/' + c.id}>{c.title.split(' - ')[0]}</a></li>)}</ol>
            <p className="ui-hint">Suggested order: {sequence.map(c => c.title.split(' - ')[0]).join(', then ')}.</p></>}
          <p className="ui-hint">This is guidance based on your answers, not a career prediction. Ask a counsellor to check what suits you. <a href="/school/contact?interest=Course%20guidance">Talk to a counsellor</a></p>
          <div className="ui-actions"><WhatsAppCta kind="path" course={top.title} interest={interest.label} label="Get my personalised learning plan on WhatsApp" className="ui-btn" />
            <a className="ui-btn ui-btn--ghost" href={'/school/courses/' + top.id} data-ev="recommended_course_click" data-ref={top.id}>Explore recommended course <ArrowUpRight size={16} aria-hidden="true" /></a></div>
        </>}
      </section>
    </div>
  </div>;
}
