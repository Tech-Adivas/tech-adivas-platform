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
    {text('stack', 'Tools', 2, '(the software and platforms used)')}
    {text('capstone', 'Capstone', 3, '(the final project)')}
    <ProgrammeWeeks body={body} set={set} />
    <ProgrammeAssessment body={body} set={set} />
    <p className="tf-help">The fee is not part of programme content and cannot be set here. Weeks, sessions and assessment below go into the same draft.</p>
  </div>;
}

type Sess = {n: number; type: string; topic: string; target: string; practical: string; evidence: string};
const SESSION_TYPES = ['Theory', 'Lab', 'Studio', 'Review', 'Panel'];
const blankWeek = (n: number) => ({week: n, module: '', concepts: '', lab: '', deliverable: ''});

/** Curriculum and syllabus of a programme: the weekly plan and, under each week, its sessions (type, topic, learning target, practical, evidence). */
function ProgrammeWeeks({body, set}: {body: Body; set: (k: string, v: unknown) => void}) {
  const weeks: Body[] = Array.isArray(body.weeks) ? body.weeks : [];
  const planned = parseInt(String(body.duration), 10) || 0;
  const put = (next: Body[]) => set('weeks', next.map((w, i) => ({...w, week: i + 1, ...(w.sessions?.length ? {sessions: w.sessions.map((x: Sess, k: number) => ({...x, n: k + 1}))} : {})})));
  const edit = (i: number, patch: Body) => put(weeks.map((w, k) => k === i ? {...w, ...patch} : w));
  const sessions = (w: Body): Sess[] => (Array.isArray(w.sessions) ? w.sessions : []);
  const total = weeks.reduce((n, w) => n + sessions(w).length, 0);
  const field = (label: string, value: string, on: (v: string) => void, rows = 2, hint = '') => <label>{label}{hint && <span> {hint}</span>}<textarea rows={rows} value={value ?? ''} onChange={e => on(e.target.value)} style={{width: '100%'}} /></label>;
  return <section className="stl-weeks" aria-label="Curriculum and weekly plan">
    <h4>Curriculum: weekly plan and sessions</h4>
    <p className="tf-help">{weeks.length} week{weeks.length === 1 ? '' : 's'} planned{planned ? ` of ${planned} in the duration` : ''}, {total} session{total === 1 ? '' : 's'} described. The number of weeks must match the duration above.</p>
    {weeks.map((w, i) => <details key={i} className="stl-week" open={weeks.length <= 2}>
      <summary>Week {i + 1}: {w.module || 'Untitled'} <span>({sessions(w).length} session{sessions(w).length === 1 ? '' : 's'})</span></summary>
      <label>Module or theme<input value={w.module ?? ''} onChange={e => edit(i, {module: e.target.value})} style={{width: '100%'}} /></label>
      {field('Concepts covered', w.concepts, v => edit(i, {concepts: v}), 3)}
      {field('Lab or practical', w.lab, v => edit(i, {lab: v}), 3)}
      {field('Deliverable at the end of the week', w.deliverable, v => edit(i, {deliverable: v}), 2)}
      <h5>Sessions in week {i + 1} <span>(optional, at most 6)</span></h5>
      {sessions(w).map((x, k) => <fieldset key={k} className="stl-session"><legend>Session {k + 1}</legend>
        <div className="stl-two"><label>Type<select value={x.type} onChange={e => edit(i, {sessions: sessions(w).map((y, j) => j === k ? {...y, type: e.target.value} : y)})}>{[...new Set([...SESSION_TYPES, x.type].filter(Boolean))].map(t => <option key={t}>{t}</option>)}</select></label>
          <label>Topic<input value={x.topic} onChange={e => edit(i, {sessions: sessions(w).map((y, j) => j === k ? {...y, topic: e.target.value} : y)})} style={{width: '100%'}} /></label></div>
        {field('Learning target', x.target, v => edit(i, {sessions: sessions(w).map((y, j) => j === k ? {...y, target: v} : y)}))}
        {field('Guided practical', x.practical, v => edit(i, {sessions: sessions(w).map((y, j) => j === k ? {...y, practical: v} : y)}))}
        {field('Evidence the learner shows', x.evidence, v => edit(i, {sessions: sessions(w).map((y, j) => j === k ? {...y, evidence: v} : y)}), 1)}
        <button type="button" className="stl-ghost" onClick={() => edit(i, {sessions: sessions(w).filter((_, j) => j !== k)})}>Remove session {k + 1}</button></fieldset>)}
      <p className="stl-row"><button type="button" className="stl-ghost" disabled={sessions(w).length >= 6} onClick={() => edit(i, {sessions: [...sessions(w), {n: sessions(w).length + 1, type: 'Theory', topic: '', target: '', practical: '', evidence: ''}]})}>Add a session</button>
        <button type="button" className="stl-ghost" onClick={() => { if (confirm(`Remove week ${i + 1} and its sessions?`)) put(weeks.filter((_, k) => k !== i)); }}>Remove week {i + 1}</button></p>
    </details>)}
    <p><button type="button" className="stl-ghost" onClick={() => put([...weeks, blankWeek(weeks.length + 1)])}>Add a week</button></p>
  </section>;
}

/** Assessment rows, weights and the pass rule. Weights must add up to 100. */
function ProgrammeAssessment({body, set}: {body: Body; set: (k: string, v: unknown) => void}) {
  const a: Body = body.assessment ?? {rows: [], scoring: '', passRule: '', gates: [], gatesNote: '', individual: '', reassessment: ''};
  const rows: string[][] = Array.isArray(a.rows) ? a.rows : [];
  const total = rows.reduce((n, r) => n + (parseInt(String(r[1]), 10) || 0), 0);
  const put = (patch: Body) => set('assessment', {...a, ...patch});
  const cell = (i: number, j: number, v: string) => put({rows: rows.map((r, k) => k === i ? r.map((c, m) => m === j ? v : c) : r)});
  return <section className="stl-weeks" aria-label="Assessment">
    <h4>Assessment</h4>
    <p className="tf-help">Weights add up to {total}%{total === 100 ? '' : ' (they must add up to 100%)'}.</p>
    {rows.map((r, i) => <div key={i} className="stl-assess"><label>Part<input value={r[0] ?? ''} onChange={e => cell(i, 0, e.target.value)} /></label><label>Weight<input value={r[1] ?? ''} onChange={e => cell(i, 1, e.target.value)} placeholder="25%" /></label><label>Evidence<input value={r[2] ?? ''} onChange={e => cell(i, 2, e.target.value)} /></label>
      <button type="button" className="stl-ghost" onClick={() => put({rows: rows.filter((_, k) => k !== i)})}>Remove row {i + 1}</button></div>)}
    <p><button type="button" className="stl-ghost" onClick={() => put({rows: [...rows, ['', '', '']]})}>Add an assessment row</button></p>
    <label>Pass rule<textarea rows={2} value={a.passRule ?? ''} onChange={e => put({passRule: e.target.value})} style={{width: '100%'}} /></label>
  </section>;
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
