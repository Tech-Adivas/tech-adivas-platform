'use client';
import {useState} from 'react';
import './styles/ui.css';

/** Pre-recorded traces only: no model call, no keys, no personal data. */
const traces = {
  naive: {
    code: ['chunks = [text[i:i+500] for i in range(0, len(text), 500)]', 'hits = index.search(embed(question), k=3)', 'prompt = "\\n".join(hits) + question', 'return llm(prompt)'],
    out: 'The notice period is 30 days.',
    notes: [
      {l: 1, t: 'Fixed chunks cut the clause.'},
      {l: 2, t: 'Returns the older policy.'},
      {l: 4, t: 'No citation check.'},
    ],
  },
  engineered: {
    code: ['@mcp.tool()', 'async def answer(q: str) -> Cited:', '    hits = await hybrid(q, graph=True, rerank=True)', '    return verify(compose(q, hits), hits)'],
    out: 'The notice period is 60 days (Amendment 2, clause 4.1).',
    notes: [
      {l: 3, t: 'Links the amendment to its clause.'},
      {l: 4, t: 'Every claim must map to a source.'},
    ],
  },
};

export function CodeAutopsy() {
  const [tab, setTab] = useState<'naive' | 'engineered'>('naive');
  const [ran, setRan] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const t = traces[tab];
  return <div className="ui-ca">
    <div className="ui-ca__tabs" role="tablist" aria-label="Code autopsy">
      {(['naive', 'engineered'] as const).map(k => <button key={k} role="tab" id={'nx-t-' + k} aria-selected={tab === k} aria-controls="nx-panel" onClick={() => {setTab(k); setRan(false); setOpen(null);}}>{k === 'naive' ? 'Naive' : 'Engineered'}</button>)}
    </div>
    <div id="nx-panel" role="tabpanel" aria-labelledby={'nx-t-' + tab} className="ui-term">
      <pre>{t.code.map((c, i) => <code key={i} className={t.notes.some(n => n.l === i + 1 && open === t.notes.indexOf(n)) ? 'hot' : ''}><span aria-hidden="true">{i + 1}</span>{c}{'\n'}</code>)}</pre>
      <button className="ui-term__run" onClick={() => setRan(true)}>Run</button>
      {ran && <p className="ui-term__out" aria-live="polite">Q: What is the notice period?<br /><b className={tab === 'naive' ? 'bad' : 'ok'}>{t.out}</b></p>}
    </div>
    <ol className="ui-notes">{t.notes.map((n, i) => <li key={n.t}><button aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>Line {n.l}</button>{open === i && <span>{n.t}</span>}</li>)}</ol>
    <p className="ui-ca__foot">The kind of fault you fix in week 3 of PAISE.</p>
  </div>;
}

type Profile = 'school' | 'college' | 'pro' | 'dev';
type Exp = 'no' | 'little' | 'yes';
const profiles: {id: Profile; label: string; tier: string}[] = [
  {id: 'school', label: 'I am new to technology', tier: 'Foundation'},
  {id: 'college', label: 'I am in college or a graduate', tier: 'Production AI & Systems'},
  {id: 'pro', label: 'I lead or build systems at work', tier: 'Executive Architecture'},
  {id: 'dev', label: 'I am a developer', tier: 'Application Engineering'},
];
const exps: {id: Exp; label: string}[] = [{id: 'no', label: 'No'}, {id: 'little', label: 'A little'}, {id: 'yes', label: 'Yes'}];
const map: Record<Profile, Record<Exp, [string, string, string]>> = {
  school: {no: ['FOUND-PSDA', 'Problem Solving with Data & AI', '6 weeks'], little: ['AML-DI', 'Applied Machine Learning & Data Intelligence', '6 weeks'], yes: ['FOUND-PSDA', 'Problem Solving with Data & AI, then One Street, One Solution', '6 + 10 weeks']},
  college: {no: ['FOUND-PSDA', 'Problem Solving with Data & AI', '6 weeks'], little: ['PAISE', 'Production AI & Agentic Systems Engineering', '10 weeks'], yes: ['PAISE', 'Production AI & Agentic Systems Engineering', '10 weeks']},
  pro: {no: ['FOUND-PSDA', 'Problem Solving with Data & AI', '6 weeks'], little: ['EAIA', 'Enterprise AI Systems & LLMOps Architect', '6 weekends'], yes: ['EAIA', 'Enterprise AI Systems & LLMOps Architect', '6 weekends']},
  dev: {no: ['FS-PY-AI', 'Asynchronous Python Full-Stack & Microservices', '8 weeks'], little: ['FS-JAVA-AI', 'Enterprise Java Full-Stack & Applied AI', '10 weeks'], yes: ['PAISE', 'Production AI & Agentic Systems Engineering', '10 weeks']},
};

/** One question, four answers, one recommendation. Nothing is stored or sent. */
export function PathwaySelector() {
  const [p, setP] = useState<Profile | ''>('');
  const [e, setE] = useState<Exp | ''>('');
  const r = p && e ? map[p][e] : null;
  return <div className="ui-ps">
    <h2>Where are you starting from?</h2>
    <div className="ui-opts" role="radiogroup" aria-label="Where are you starting from">
      {profiles.map(x => <button key={x.id} role="radio" aria-checked={p === x.id} onClick={() => {setP(x.id); setE('');}}><small>{x.tier}</small>{x.label}</button>)}
    </div>
    {p && <><h3>Have you written code that others use?</h3>
      <div className="ui-opts ui-opts--row" role="radiogroup" aria-label="Coding experience">{exps.map(x => <button key={x.id} role="radio" aria-checked={e === x.id} onClick={() => setE(x.id)}>{x.label}</button>)}</div></>}
    <div aria-live="polite">{r && <div className="ui-res"><small>{r[0]} · {r[2]}</small><strong>{r[1]}</strong><a className="ui-btn" href={'/school/programmes/' + r[0].toLowerCase()}>View the programme</a><a className="ui-alt" href="/school/diagnostic">Take the diagnostic first</a><a className="ui-alt" href="/school/contact?interest=Course%20guidance">See other options</a></div>}</div>
    <p className="ui-hint">Nothing is saved until you submit.</p>
  </div>;
}
