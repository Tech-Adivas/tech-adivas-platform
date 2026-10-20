'use client';
import {useEffect, useMemo, useRef, useState} from 'react';
import {ArrowRight, ArrowUpRight, Sparkles} from 'lucide-react';
import {matchGoal, type Goal, type HomeCourse} from '@/lib/genz-home';

/* School home, Gen Z sections: "Ask ADIVAS" (a goal → a three-step path of real programmes), the AI skill map, and
   "Try it in 60 seconds" with real school-level questions in English or Tamil. */

const dur = (c: HomeCourse) => { const m = c.weeks / 4; return (m >= 1 ? (Number.isInteger(m) ? m : m.toFixed(1)) + (m === 1 ? ' month' : ' months') : c.weeks + ' weeks') + ' · ' + c.hours + ' hrs'; };

export function AskAdivas({goals, courses}: {goals: Goal[]; courses: Record<string, HomeCourse>}) {
  const [q, setQ] = useState(''), [goal, setGoal] = useState<Goal | null>(null), [miss, setMiss] = useState(false);
  const ask = (e: React.FormEvent) => { e.preventDefault(); const t = q.trim(); if (!t) return; const g = matchGoal(goals, t); setGoal(g); setMiss(!g); };
  const steps = goal ? goal.ids.map(id => courses[id]).filter(Boolean) : [];
  return (
    <div className="gz-ask">
      <form onSubmit={ask} role="search" aria-label="Ask ADIVAS">
        <Sparkles size={18} aria-hidden="true" />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="What do you want to become? e.g. data analyst" aria-label="What do you want to become?" maxLength={120} autoComplete="off" />
        <button className="sh-btn red" type="submit">Show my path <ArrowRight size={16} aria-hidden="true" /></button>
      </form>
      <ul className="gz-chips" aria-label="Popular goals">{goals.slice(0, 8).map(g => <li key={g.key}><button type="button" aria-pressed={goal?.key === g.key} onClick={() => { setGoal(g); setMiss(false); setQ(g.label); }}>{g.label}</button></li>)}</ul>
      <div aria-live="polite">
        {goal && <div className="gz-path">
          <p className="gz-path-k">Your path · {goal.label}</p>
          <h3>Three steps. One real project.</h3>
          <ol>{steps.map((c, i) => <li key={c.id}><a href={'/school/courses/' + c.id}><b>{['Start', 'Grow', 'Stand out'][i]}</b><strong>{c.title}</strong><span>{c.level} · {dur(c)}</span></a></li>)}</ol>
          <div className="gz-path-row"><span>You will build <b>{goal.build}</b>.</span><a className="sh-btn red" href={'/school/contact?interest=' + encodeURIComponent(goal.label)}>Plan it with a counsellor <ArrowUpRight size={16} aria-hidden="true" /></a></div>
          <p className="gz-path-note">A suggestion from our real course list. A counsellor confirms batches, fees and fit.</p>
        </div>}
        {miss && <p className="gz-miss">We could not match that yet. Try one of the goals above, or <a href="/school/path">discover your learning path</a>.</p>}
      </div>
    </div>
  );
}

export function SkillMap({ai, other, courses}: {ai: string[]; other: string[]; courses: Record<string, HomeCourse>}) {
  const [pick, setPick] = useState(ai.find(id => courses[id]) ?? ai[0]);
  const nodes = useMemo(() => {
    const short = (t: string) => t.replace(/ \(.*\)/, '').replace(' and Business Leaders', '').replace(' and Accounting', '').replace(' & Digital Confidence', '').replace('AI & Creative Coding for Teens', 'AI Coding for Teens');
    const a = ai.filter(id => courses[id]), o = other.filter(id => courses[id]);
    return [...a.map((id, i) => { const t = i / a.length * Math.PI * 2 - Math.PI / 2; return {id, t: short(courses[id].title), x: 50 + Math.cos(t) * 27, y: 50 + Math.sin(t) * 31, ai: true}; }),
      ...o.map((id, i) => { const t = i / o.length * Math.PI * 2 - Math.PI / 2 + .35; return {id, t: short(courses[id].title), x: 50 + Math.cos(t) * 39, y: 50 + Math.sin(t) * 42, ai: false}; })];
  }, [ai, other, courses]);
  const c = courses[pick];
  return (
    <div className="gz-map">
      <div className="gz-map-area">
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">{nodes.map(n => <line key={n.id} x1="50" y1="50" x2={n.x} y2={n.y} className={n.ai ? 'on' : ''} vectorEffect="non-scaling-stroke" />)}</svg>
        <span className="gz-hub" aria-hidden="true">AI</span>
        <ul aria-label="Programmes on the skill map">{nodes.map(n => <li key={n.id} style={{'--x': n.x + '%', '--y': n.y + '%'} as React.CSSProperties}>
          <button type="button" className={'gz-node' + (n.ai ? ' ai' : '')} aria-pressed={pick === n.id} onClick={() => setPick(n.id)}>{n.t}</button></li>)}</ul>
        <p className="gz-legend"><span><i className="ai" />AI route</span><span><i />Other skills</span></p>
      </div>
      {c && <div className="gz-map-card" aria-live="polite">
        <h3>{c.title}</h3>
        <p className="gz-meta"><span>{c.level}</span><span>{dur(c)}</span>{c.ai && <span className="ai">AI</span>}</p>
        <p>{c.summary}</p>
        <a className="sh-btn red" href={'/school/courses/' + c.id}>See the course <ArrowUpRight size={16} aria-hidden="true" /></a>
      </div>}
    </div>
  );
}

export type TryQ = {course: string; courseId: string; en: {q: string; options: string[]; explain: string}; ta: {q: string; options: string[]; explain: string}; answer: number};
export function TryIt({questions}: {questions: TryQ[]}) {
  const [lang, setLang] = useState<'en' | 'ta'>('en');
  return (
    <>
      <div className="gz-lang" role="group" aria-label="Question language">
        <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>English</button>
        <button type="button" aria-pressed={lang === 'ta'} onClick={() => setLang('ta')} lang="ta">தமிழ்</button>
      </div>
      <ul className="gz-try">{questions.map((q, i) => <TryCard key={q.courseId + i} q={q} lang={lang} />)}</ul>
    </>
  );
}

function TryCard({q, lang}: {q: TryQ; lang: 'en' | 'ta'}) {
  const [chosen, setChosen] = useState<number | null>(null), [left, setLeft] = useState(60), [started, setStarted] = useState(false), [paused, setPaused] = useState(false);
  const ref = useRef<HTMLLIElement>(null), t = q[lang], done = chosen !== null || left <= 0;
  useEffect(() => { const el = ref.current; if (!el) return; const io = new IntersectionObserver(e => { if (e[0].isIntersecting) setStarted(true); }, {threshold: .6}); io.observe(el); return () => io.disconnect(); }, []);
  useEffect(() => { if (!started || done || paused) return; const id = setInterval(() => setLeft(s => s - 1), 1000); return () => clearInterval(id); }, [started, done, paused]);
  return (
    <li ref={ref} className="gz-q" lang={lang}>
      <span className="gz-q-k">{q.course}</span>
      <h3>{t.q}</h3>
      <div className="gz-opts">{t.options.map((o, i) => <button key={i} type="button" disabled={done} onClick={() => setChosen(i)}
        className={done ? (i === q.answer ? 'ok' : i === chosen ? 'no' : '') : ''} aria-pressed={chosen === i}>{o}</button>)}</div>
      <p className="gz-fb" aria-live="polite">{chosen === null && left > 0 ? <><span className="gz-timer">{left}s</span> <button type="button" className="gz-pause" onClick={() => setPaused(p => !p)} aria-pressed={paused}>{paused ? (lang === 'ta' ? 'தொடர்' : 'Resume') : (lang === 'ta' ? 'இடைநிறுத்து' : 'Pause timer')}</button></>
        : <>{chosen === q.answer ? (lang === 'ta' ? 'சரி! ' : 'Correct! ') : chosen === null ? (lang === 'ta' ? 'நேரம் முடிந்தது. ' : 'Time up. ') : (lang === 'ta' ? 'இன்னும் சற்று. ' : 'Not quite. ')}{t.explain}</>}</p>
      <a className="gz-q-more" href={'/school/courses/' + q.courseId}>{lang === 'ta' ? 'இந்தப் படிப்பைப் பாருங்கள் →' : 'Explore this course →'}</a>
    </li>
  );
}
