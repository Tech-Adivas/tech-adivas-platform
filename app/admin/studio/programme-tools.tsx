'use client';
import {useMemo} from 'react';

type Body = Record<string, any>;
const lines = (v: unknown) => (Array.isArray(v) ? v.join('\n') : '');
const toList = (t: string) => t.split('\n').map(x => x.trim()).filter(Boolean);

/** Plain fields for the parts of a programme people edit most. Everything else stays in the advanced JSON editor. */
export function ProgrammeFields({json, setJson}: {json: string; setJson: (s: string) => void}) {
  const body = useMemo<Body | null>(() => { try { return JSON.parse(json); } catch { return null; } }, [json]);
  if (!body) return <p role="alert" className="st-msg err">The content is not valid JSON, so the form is unavailable. Fix it in the advanced editor below.</p>;
  const set = (k: string, v: unknown) => setJson(JSON.stringify({...body, [k]: v}, null, 2));
  const text = (k: string, label: string, rows = 0, hint = '') => <label key={k}>{label}{hint && <span> {hint}</span>}{rows
    ? <textarea rows={rows} value={body[k] ?? ''} onChange={e => set(k, e.target.value)} style={{width: '100%'}} />
    : <input value={body[k] ?? ''} onChange={e => set(k, e.target.value)} style={{width: '100%'}} />}</label>;
  const list = (k: string, label: string, hint: string) => <label key={k}>{label}<span> {hint}</span>
    <textarea rows={Math.min(10, Math.max(4, (body[k]?.length ?? 0) + 1))} value={lines(body[k])} onChange={e => set(k, toList(e.target.value))} style={{width: '100%'}} /></label>;
  return <div className="stl-fields">
    {text('title', 'Programme title')}
    {text('tagline', 'Tagline', 0, '(one line under the title)')}
    {text('lede', 'One-line summary', 0, '(shown in the hero)')}
    {text('intro', 'Introduction', 4, '(shown in the overview)')}
    {text('audience', 'Who it is for', 4)}
    <div className="stl-two">{text('cap', 'Cohort size', 0, '(for example "12 in teams of 3")')}{text('duration', 'Duration', 0, '(for example "16 weeks")')}</div>
    {list('outcomes', 'Outcomes', '(one per line, at least 3)')}
    {list('modules', 'Module names', '(one per line; shown on the home page and programme page)')}
    {list('graduates', 'You graduate with', '(one per line)')}
    <p className="tf-help">Weeks, hours, assessment and tools are edited in the advanced JSON editor. The fee is not part of programme content and cannot be set here.</p>
  </div>;
}

/** A readable view of a programme version, for review and preview. */
export function ProgrammeView({c}: {c: Body}) {
  const rows: [string, string, string][] = c.assessment?.rows ?? [];
  return <article className="stl-pv">
    <header><h2>{c.title}</h2>{c.tagline && <p className="stl-pv-tag">{c.tagline}</p>}{c.lede && <p>{c.lede}</p>}
      <ul className="stl-pv-facts"><li>{c.duration}</li><li>{String(c.hours ?? '').split(':')[0]}</li><li>Cohort: {c.cap}</li></ul></header>
    <section><h3>Introduction</h3><p>{c.intro}</p></section>
    <section><h3>Who it is for</h3><p>{c.audience}</p></section>
    <section><h3>Outcomes</h3><ul>{(c.outcomes ?? []).map((o: string) => <li key={o}>{o}</li>)}</ul></section>
    {c.modules?.length > 0 && <section><h3>Modules</h3><ol className="stl-pv-mods">{c.modules.map((m: string) => <li key={m}>{m}</li>)}</ol></section>}
    {c.graduates?.length > 0 && <section><h3>You graduate with</h3><ul>{c.graduates.map((g: string) => <li key={g}>{g}</li>)}</ul></section>}
    <section><h3>Week by week</h3><ol className="stl-pv-weeks">{(c.weeks ?? []).map((w: Body) => <li key={w.week}><details><summary>Week {w.week}: {w.module}</summary><p><b>Learn:</b> {w.concepts}</p><p><b>Do:</b> {w.lab}</p><p><b>Deliver:</b> {w.deliverable}</p></details></li>)}</ol></section>
    {c.assessment && <section><h3>Assessment</h3><table><thead><tr><th scope="col">Part</th><th scope="col">Weight</th><th scope="col">Evidence</th></tr></thead><tbody>{rows.map(([a, w, e]) => <tr key={a}><td><b>{a}</b></td><td>{w}</td><td>{e}</td></tr>)}</tbody></table>{c.assessment.passRule && <p><b>{c.assessment.passRule}</b></p>}</section>}
    <section><h3>Tools</h3><p>{c.stack}</p></section>
  </article>;
}
