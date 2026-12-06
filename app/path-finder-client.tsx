'use client';
import {useEffect, useRef, useState} from 'react';
import {ArrowRight, ArrowUpRight, Check, Sparkles, Code2, BarChart3, Cloud, Bot} from 'lucide-react';
import {levelLabel, durationLabel, levels} from '@/lib/taxonomy';
import {INTERESTS, KNOWLEDGE, STAGES, findCourses, type Answers, type Interest} from '@/lib/path-finder';
import type {FinderCourse} from '@/lib/path-finder';
import {WhatsAppCta} from './whatsapp-cta';
import {track} from './track';
import {courseArt} from './course-art';

type Option = {id: string; label: string};
const group = (name: string, legend: string, opts: Option[], value: string | null, set: (v: string) => void, cls = 'pt-opts') => (
  <fieldset><legend>{legend}</legend>
    <div className={cls} role="radiogroup" aria-label={legend}>{opts.map(o => <label key={o.id} className={value === o.id ? 'on' : ''}><input type="radio" name={name} checked={value === o.id} onChange={() => set(o.id)} /><span>{o.label}</span></label>)}</div>
  </fieldset>
);

const ICONS: Record<string, typeof Sparkles> = {ai: Sparkles, fullstack: Code2, data: BarChart3, cloud: Cloud};
const STEPS = ['Choose a skill', 'Your pathway', 'Get your plan'];
const rank = (l: string) => levels.findIndex(x => x.id === l);

/**
 * "Find my course": three questions at most, one bordered card. Left: choose the skill (and optionally refine). Right: a learning plan with a recommended pathway,
 * up to three matching programmes, the entry level, skills, a practical project, a suggested order and an optional WhatsApp or counselling step.
 * Runs in the browser: no sign-in, no typed text, no contact details before results. Only counts of the choices (never a person) are sent (lib/cro-events.ts).
 * It is guidance, not a career prediction, and it promises no outcome.
 */
export function PathFinder({courses, name = 'pf', variant = 'plan'}: {courses: FinderCourse[]; name?: string; variant?: 'plan' | 'chat'}) {
  const [a, setA] = useState<Partial<Answers>>({});
  const started = useRef(false), completed = useRef(false), viewed = useRef('');
  const results = a.interest ? findCourses(courses, a as Answers) : [];
  const top = results[0]?.course;
  const interest = INTERESTS.find(i => i.id === a.interest);
  const step = !a.interest ? 0 : top ? 2 : 1;
  const sequence = [...results].sort((x, y) => rank(x.course.level) - rank(y.course.level)).map(r => r.course);
  const pick = (v: Interest) => {
    if (!started.current) { started.current = true; track('learning_path_started'); }
    track('course_interest_selected', v);
    setA({...a, interest: v});
    if (!completed.current) { completed.current = true; track('learning_path_completed'); }
  };
  useEffect(() => { if (top && viewed.current !== a.interest) { viewed.current = a.interest!; track('finder_result_view'); } }, [top, a.interest]);
  const plan = top && interest ? <>
              <h3 className="pt-path-h">Your learning plan</h3>
              <p className="pt-meta">Pathway: {interest.label}</p>
              <article className="pt-card pt-top">
                <header className="ca-row"><div><p className="pt-flag">Recommended course</p><h4><a href={'/school/courses/' + top.id}>{top.title}</a></h4><p className="pt-meta">Entry level: {levelLabel(top.level)} · {durationLabel(top.weeks)}</p></div>{courseArt(top.id, 'ca-s')}</header>
                <p>{top.outcome}</p>
                {!!top.skills?.length && <><p className="pt-lab">Skills you could develop</p><ul className="pt-skills">{top.skills.map(s => <li key={s}>{s}</li>)}</ul></>}
                {top.project && <p><span className="pt-lab">Example practical project</span><br />{top.project}</p>}
              </article>
              {results.length > 1 && <><p className="pt-lab">Matching programmes</p><ol className="pt-steps" aria-label="Matching programmes">{results.map(({course: c}) => <li key={c.id} className={c.id === top.id ? 'on' : ''}><a href={'/school/courses/' + c.id}>{c.title.split(' - ')[0]}</a></li>)}</ol>
                <p className="pt-meta">Suggested order: {sequence.map(c => c.title.split(' - ')[0]).join(', then ')}.</p></>}
              <p className="pt-meta">This is guidance based on your answers, not a career prediction. Ask a counsellor to check what suits you. <a href="/school/contact?interest=Course%20guidance">Talk to a counsellor</a></p>
              <div className="pt-actions">
                <WhatsAppCta kind="path" course={top.title} interest={interest.label} label="Get My Personalised Learning Plan on WhatsApp" />
                <a className="sh-btn" href={'/school/courses/' + top.id} data-ev="recommended_course_click" data-ref={top.id}>Explore Recommended Courses <ArrowUpRight size={16} aria-hidden="true" /></a>
              </div>
            </> : null;
  if (variant === 'chat') return (
    <div className="ptc ptc-chat cg" data-step={step + 1}>
      <div className="cg-head"><span className="cg-avatar" aria-hidden="true"><Bot size={22} /></span><p className="cg-title">ADIVAS course guide</p></div>
      <div className="cg-thread">
        <p className="cg-bubble bot">Hi! What would you like to explore?</p>
        <form className="pt-form" onSubmit={e => e.preventDefault()} aria-label="Your answers">
          <fieldset><legend className="cg-legend">Which technology skill could open your next opportunity?</legend>
            <div className="cg-chips" role="radiogroup" aria-label="Technology skill">
              {INTERESTS.map(o => { const Icon = ICONS[o.id] ?? Sparkles, on = a.interest === o.id; return (
                <label key={o.id} className={'ptc-choice cg-chip' + (on ? ' on' : '')} data-k={o.id}>
                  <input type="radio" name={name + '-interest'} checked={on} onChange={() => pick(o.id)} />
                  <Icon size={18} aria-hidden="true" className="ptc-ic" /><span>{o.label}</span>{on && <Check size={16} aria-hidden="true" className="ptc-tick" />}
                </label>); })}
            </div>
          </fieldset>
        </form>
        <section className="ptc-out cg-out" aria-live="polite" aria-label="Your learning plan">
          {a.interest && !top && <p className="cg-bubble bot">No course matches these answers yet. <a href="/school/courses">See all courses</a> or <a href="/school/contact?interest=Course%20guidance">talk to a counsellor</a>.</p>}
          {plan && <div className="cg-bubble bot cg-plan">{plan}</div>}
        </section>
      </div>
      <p className="cg-note">Explore first. No phone number needed.</p>
      <form className="cg-ask" action="/school/help" method="get" role="search" aria-label="Ask a question">
        <input type="text" name="q" placeholder="Ask a question…" aria-label="Ask a question" maxLength={300} autoComplete="off" />
        <button className="sh-btn" type="submit">Ask <ArrowRight size={16} aria-hidden="true" /></button>
      </form>
    </div>
  );
  return (
    <div className="ptc" data-step={step + 1}>
      <ol className="ptc-steps" aria-label="Progress">{STEPS.map((t, i) => <li key={t} className={i < step ? 'done' : i === step ? 'now' : ''} aria-current={i === step ? 'step' : undefined}><b>{i < step ? <Check size={14} aria-hidden="true" /> : i + 1}</b><span>{t}</span></li>)}</ol>
      <div className="row g-4 ptc-row">
        <div className="col-12 col-lg-5">
          <form className="pt-form" onSubmit={e => e.preventDefault()} aria-label="Your answers">
            <fieldset><legend>Which technology skill could open your next opportunity?</legend>
              <div className="row g-3 ptc-grid" role="radiogroup" aria-label="Technology skill">
                {INTERESTS.map(o => { const Icon = ICONS[o.id] ?? Sparkles, on = a.interest === o.id; return (
                  <div key={o.id} className="col-12 col-sm-6 col-lg-12 col-xl-6"><label className={'ptc-choice' + (on ? ' on' : '')} data-k={o.id}>
                    <input type="radio" name={name + '-interest'} checked={on} onChange={() => pick(o.id)} />
                    <Icon size={20} aria-hidden="true" className="ptc-ic" /><span>{o.label}</span>{on && <Check size={18} aria-hidden="true" className="ptc-tick" />}
                  </label></div>); })}
              </div>
            </fieldset>
            {a.interest && <details className="pt-refine"><summary>Refine (optional)</summary>
              {group(name + '-stage', 'I am a', STAGES, a.stage ?? null, v => setA({...a, stage: v as Answers['stage']}))}
              {group(name + '-knowledge', 'My knowledge of it today', KNOWLEDGE, a.knowledge ?? null, v => setA({...a, knowledge: v as Answers['knowledge']}))}
            </details>}
          </form>
        </div>
        <div className="col-12 col-lg-7">
          <section className="ptc-out" aria-live="polite" aria-label="Your learning plan">
            {!a.interest && <div className="ptc-empty"><h3>What you will get</h3><p className="pt-hint">Pathway, course, skills, project and months. Nothing is saved.</p><ul className="ptc-preview" aria-hidden="true">{['Pathway', 'Course', 'Skills', 'Project', 'Months'].map(t => <li key={t} data-label={t} />)}</ul></div>}
            {a.interest && !top && <p>No course matches these answers yet. <a href="/school/courses">See all courses</a> or <a href="/school/contact?interest=Course%20guidance">talk to a counsellor</a>.</p>}
            {plan}
          </section>
        </div>
      </div>
    </div>
  );
}
