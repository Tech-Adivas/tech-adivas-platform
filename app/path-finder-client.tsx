'use client';
import {useState} from 'react';
import {ArrowUpRight} from 'lucide-react';
import {levelLabel, durationLabel} from '@/lib/taxonomy';
import {INTERESTS, KNOWLEDGE, STAGES, findCourses, type Answers, type FinderCourse} from '@/lib/path-finder';

type Option = {id: string; label: string};
const group = (name: string, legend: string, opts: Option[], value: string | null, set: (v: string) => void) => (
  <fieldset><legend>{legend}</legend>
    <div className="pt-opts" role="radiogroup" aria-label={legend}>{opts.map(o => <label key={o.id} className={value === o.id ? 'on' : ''}><input type="radio" name={name} checked={value === o.id} onChange={() => set(o.id)} /><span>{o.label}</span></label>)}</div>
  </fieldset>
);

/** "Find my course": three questions, up to three courses, each with one line and a link. Runs entirely in the browser: no sign-in, nothing stored, nothing sent. */
export function PathFinder({courses, name = 'pf'}: {courses: FinderCourse[]; name?: string}) {
  const [a, setA] = useState<Partial<Answers>>({});
  const done = a.stage && a.interest && a.knowledge;
  const results = done ? findCourses(courses, a as Answers) : [];
  return (
    <div className="pt">
      <form className="pt-form" onSubmit={e => e.preventDefault()} aria-label="Your answers">
        {group(name + '-stage', '1. I am a', STAGES, a.stage ?? null, v => setA({...a, stage: v as Answers['stage']}))}
        {group(name + '-interest', '2. I want to work on', INTERESTS, a.interest ?? null, v => setA({...a, interest: v as Answers['interest']}))}
        {group(name + '-knowledge', '3. My knowledge of it today', KNOWLEDGE, a.knowledge ?? null, v => setA({...a, knowledge: v as Answers['knowledge']}))}
      </form>
      <section className="pt-out" aria-live="polite" aria-label="Suggested courses">
        {done && !results.length && <p>No course matches these answers yet. <a href="/school/courses">See all courses</a> or <a href="/school/contact?interest=Course%20guidance">talk to a counsellor</a>.</p>}
        {results.length > 0 && <ol className="pt-list">
          {results.map(({course: c}) => <li key={c.id} className="pt-card">
            <header><h3><a href={'/school/courses/' + c.id}>{c.title}</a></h3><p className="pt-meta">{levelLabel(c.level)} · {durationLabel(c.weeks)}</p></header>
            <p>{c.outcome}</p>
            <a className="pt-go" href={'/school/courses/' + c.id}>View course <ArrowUpRight size={16} aria-hidden="true" /></a>
          </li>)}
        </ol>}
      </section>
    </div>
  );
}
