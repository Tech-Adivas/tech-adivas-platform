'use client';
import {useState} from 'react';
import {ArrowUpRight} from 'lucide-react';
import {durationLabel} from '@/lib/taxonomy';

export type Slim = {id: string; title: string; level: string; levelRank: number; subject: string; weeks: number; type: string};
type Opt = {id: string; label: string};

const startLevels: Record<string, string[]> = {school: ['beginner'], college: ['beginner', 'intermediate', 'advanced'], professional: ['beginner', 'intermediate', 'advanced']};
const who: Opt[] = [{id: 'school', label: 'School student'}, {id: 'college', label: 'College student or graduate'}, {id: 'professional', label: 'Working professional'}];

export function PathwayFinder({courses, subjects}: {courses: Slim[]; subjects: (Opt & {goal: string})[]}) {
  const [tier, setTier] = useState('');
  const [subject, setSubject] = useState('');
  const picks = tier && subject ? (() => {
    const inSubject = courses.filter(c => c.subject === subject);
    const fit = inSubject.filter(c => startLevels[tier].includes(c.level));
    return (fit.length ? fit : inSubject).sort((a, b) => a.levelRank - b.levelRank || a.title.localeCompare(b.title)).slice(0, 3);
  })() : [];
  const goal = subjects.find(s => s.id === subject)?.goal;
  const Pick = ({o, v, set, name}: {o: Opt[]; v: string; set: (x: string) => void; name: string}) => (
    <div className="pf-opts" role="radiogroup" aria-label={name}>
      {o.map(x => <button key={x.id} role="radio" aria-checked={v === x.id} className={v === x.id ? 'on' : ''} onClick={() => set(x.id)}>{x.label}</button>)}
    </div>
  );
  return (
    <div className="pf">
      <div><h3>1. I am a…</h3><Pick o={who} v={tier} set={setTier} name="I am a" /></div>
      <div><h3>2. I want to…</h3><Pick o={subjects.map(s => ({id: s.id, label: s.goal}))} v={subject} set={setSubject} name="I want to" /></div>
      <div className="pf-out" aria-live="polite">
        {!picks.length && <p className="pf-hint">Choose both to see programmes to explore. Nothing is saved.</p>}
        {!!picks.length && <>
          <h3>Programmes to explore first</h3>
          <ol>{picks.map(c => <li key={c.id}><a href={'/school/courses/' + c.id}><strong>{c.title}</strong><span>{c.level[0].toUpperCase() + c.level.slice(1)} · {durationLabel(c.weeks)}</span></a></li>)}</ol>
          <p className="pf-why">Why these: they match your goal ({goal?.toLowerCase()}) and are ordered from the gentlest starting level. This is a suggestion, not a decision. <a href="/school/contact?interest=Course%20guidance">Talk to a counsellor <ArrowUpRight size={14} aria-hidden="true" /></a></p>
        </>}
      </div>
    </div>
  );
}
