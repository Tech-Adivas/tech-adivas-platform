'use client';
import {useRef, useState} from 'react';
import {ArrowUpRight} from 'lucide-react';
import {levelLabel, durationLabel} from '@/lib/taxonomy';
import {INTERESTS, KNOWLEDGE, STAGES, findCourses, type Answers, type Interest} from '@/lib/path-finder';
import type {FinderCourse} from '@/lib/path-finder';
import {WhatsAppCta} from './whatsapp-cta';
import {track} from './track';

type Option = {id: string; label: string};
const group = (name: string, legend: string, opts: Option[], value: string | null, set: (v: string) => void, cls = 'pt-opts') => (
  <fieldset><legend>{legend}</legend>
    <div className={cls} role="radiogroup" aria-label={legend}>{opts.map(o => <label key={o.id} className={value === o.id ? 'on' : ''}><input type="radio" name={name} checked={value === o.id} onChange={() => set(o.id)} /><span>{o.label}</span></label>)}</div>
  </fieldset>
);

/**
 * "Find my course" in three steps. 1: pick the technology skill you are drawn to. 2: see at once a pathway, a recommended course, the skills it covers,
 * a practical project from the course, its length and level, and the next step. 3: ask on WhatsApp for a personal plan, fees and the next batch.
 * Runs in the browser: no sign-in and no typed text; only counts of the choices (never a person) are sent (lib/cro-events.ts). No outcome is promised.
 */
export function PathFinder({courses, name = 'pf'}: {courses: FinderCourse[]; name?: string}) {
  const [a, setA] = useState<Partial<Answers>>({});
  const started = useRef(false), completed = useRef(false);
  const results = a.interest ? findCourses(courses, a as Answers) : [];
  const top = results[0]?.course;
  const interest = INTERESTS.find(i => i.id === a.interest);
  const pick = (v: Interest) => {
    if (!started.current) { started.current = true; track('learning_path_started'); }
    track('course_interest_selected', v);
    setA({...a, interest: v});
    if (!completed.current) { completed.current = true; track('learning_path_completed'); }
  };
  return (
    <div className="pt">
      <form className="pt-form" onSubmit={e => e.preventDefault()} aria-label="Your answers">
        {group(name + '-interest', 'Which technology skill could open your next opportunity?', INTERESTS, a.interest ?? null, v => pick(v as Interest), 'pt-opts pt-chips')}
        {a.interest && <details className="pt-refine"><summary>Refine (optional)</summary>
          {group(name + '-stage', 'I am a', STAGES, a.stage ?? null, v => setA({...a, stage: v as Answers['stage']}))}
          {group(name + '-knowledge', 'My knowledge of it today', KNOWLEDGE, a.knowledge ?? null, v => setA({...a, knowledge: v as Answers['knowledge']}))}
        </details>}
      </form>
      <section className="pt-out" aria-live="polite" aria-label="Your suggested pathway">
        {!a.interest && <p className="pt-hint">Choose a skill and your pathway appears here.</p>}
        {a.interest && !top && <p>No course matches these answers yet. <a href="/school/courses">See all courses</a> or <a href="/school/contact?interest=Course%20guidance">talk to a counsellor</a>.</p>}
        {top && interest && <>
          <h3 className="pt-path-h">Your pathway: {interest.label}</h3>
          <ol className="pt-steps" aria-label="Courses in this pathway">{results.map(({course: c}) => <li key={c.id} className={c.id === top.id ? 'on' : ''}><a href={'/school/courses/' + c.id}>{c.title.split(' - ')[0]}</a></li>)}</ol>
          <article className="pt-card pt-top">
            <header><p className="pt-flag">Recommended course</p><h3><a href={'/school/courses/' + top.id}>{top.title}</a></h3><p className="pt-meta">{levelLabel(top.level)} · {durationLabel(top.weeks)}</p></header>
            <p>{top.outcome}</p>
            {!!top.skills?.length && <><p className="pt-lab">Skills covered</p><ul className="pt-skills">{top.skills.map(s => <li key={s}>{s}</li>)}</ul></>}
            {top.project && <p><span className="pt-lab">Example practical project</span><br />{top.project}</p>}
            <p className="pt-next"><span className="pt-lab">Next step</span><br />Ask a counsellor for the fee, the next batch and whether you meet the entry requirement.</p>
          </article>
          <div className="pt-actions">
            <WhatsAppCta kind="path" course={top.title} interest={interest.label} label="Get Your Personalised Course Plan, Fees & Next Batch Details" />
            <a className="sh-btn" href={'/school/courses/' + top.id} data-ev="recommended_course_click" data-ref={top.id}>Explore Recommended Courses <ArrowUpRight size={16} aria-hidden="true" /></a>
          </div>
        </>}
      </section>
    </div>
  );
}
