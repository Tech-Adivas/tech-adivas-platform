'use client';
import {useState} from 'react';
import {durationLabel} from '@/lib/taxonomy';
import {api, useLoad} from '@/app/portal-kit';

export function Recommendations() {
  const {data, state, reload} = useLoad<any>('/api/learn?op=recommendations');
  const [editing, setEditing] = useState(false), [pick, setPick] = useState<string[]>([]), [err, setErr] = useState('');
  if (state === 'loading' || !data) return null;                                   // nothing to show is better than a broken card
  const save = async () => { setErr(''); try { await api('/api/learn', {action: 'set-interests', interests: pick}); setEditing(false); reload(); } catch (e) { setErr((e as Error).message); } };
  const toggle = (id: string) => setPick(p => p.includes(id) ? p.filter(x => x !== id) : p.length < 5 ? [...p, id] : p);
  return (
    <section className="db-hero rc" aria-labelledby="rc-h">
      <p className="cx-eyebrow">Recommended for you</p>
      <h2 id="rc-h">{data.personalised ? 'Courses that fit where you are' : 'Good places to start'}</h2>
      {data.recommendations.length ? <ul className="rc-list">{data.recommendations.map((r: any) => (
        <li key={r.id}>
          <div><strong>{r.title}</strong><small>{r.subject} · {r.level} · {durationLabel(r.weeks)} · about {r.hoursPerWeek} hours a week</small>
            <ul className="rc-why">{r.reasons.map((x: string) => <li key={x}>{x}</li>)}</ul></div>
          <div className="rc-act"><a className="ds-btn" href={`/school/courses/${r.id}`}>View curriculum</a><a className="ds-btn" href={`/school/courses/${r.id}#request`}>Request counselling</a></div>
        </li>))}</ul>
        : <p>No suggestions right now. Choose some interests below, or ask a counsellor to help you plan your next course.</p>}
      <p className="cc-note">Suggestions use your courses, your chosen interests and your released assessment results. Fees and batch dates are shared by a counsellor.</p>
      {editing ? <fieldset className="rc-int"><legend>Choose up to 5 interests</legend>
        {data.subjects.map((s: any) => <label key={s.id}><input type="checkbox" checked={pick.includes(s.id)} onChange={() => toggle(s.id)} /> {s.label}</label>)}
        {err && <p role="alert" className="st-msg err">{err}</p>}
        <div><button onClick={() => void save()}>Save interests</button> <button className="sec" onClick={() => setEditing(false)}>Cancel</button></div></fieldset>
        : <p><button className="sec" onClick={() => { setPick(data.interests); setEditing(true); }}>{data.interests.length ? 'Change my interests' : 'Tell us your interests'}</button></p>}
    </section>
  );
}
