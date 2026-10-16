'use client';
import {useRef, useState} from 'react';
import {AI_ANSWER_INTRO, AI_CLAIMS, AI_PROMPT, GST_RATES, SAMPLE, dataView, runPython, runWorkflow} from '@/lib/future-lab';

const TABS = [
  {id: 'python', label: 'Python', blurb: 'Change the prices or the GST rate and run the code.'},
  {id: 'data', label: 'Data', blurb: 'Switch the month and the branches and read the numbers.'},
  {id: 'workflow', label: 'Workflow', blurb: 'See how an enquiry moves through an automated workflow.'},
  {id: 'ai', label: 'AI check', blurb: 'An AI-style answer says four things. Which ones hold?'},
] as const;

/**
 * The ADIVAS Future Lab: four small working examples that run only in the browser. Nothing is sent anywhere and no AI service is used; each tab says so.
 * Tabs follow the WAI-ARIA tabs pattern (arrow keys, Home and End). Every result is plain text, so nothing depends on colour or animation.
 */
export type LabTab = (typeof TABS)[number]['id'];
export function FutureLab({only}: {only?: LabTab[]} = {}) {
  const tabs = only?.length ? TABS.filter(t => only.includes(t.id)) : TABS;
  const [tab, setTab] = useState<LabTab>(tabs[0].id), refs = useRef<(HTMLButtonElement | null)[]>([]);
  const key = (e: React.KeyboardEvent, i: number) => {
    const to = e.key === 'ArrowRight' ? (i + 1) % tabs.length : e.key === 'ArrowLeft' ? (i + tabs.length - 1) % tabs.length : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : -1;
    if (to >= 0) { e.preventDefault(); setTab(tabs[to].id); refs.current[to]?.focus(); }
  };
  return (
    <div className="fl">
      {tabs.length > 1 && <div className="fl-tabs" role="tablist" aria-label="Future Lab examples">
        {tabs.map((t, i) => <button key={t.id} ref={el => { refs.current[i] = el; }} role="tab" id={'fl-t-' + t.id} aria-selected={tab === t.id} aria-controls={'fl-p-' + t.id} tabIndex={tab === t.id ? 0 : -1} onClick={() => setTab(t.id)} onKeyDown={e => key(e, i)}>{t.label}</button>)}
      </div>}
      {tabs.map(t => <div key={t.id} role="tabpanel" id={'fl-p-' + t.id} {...(tabs.length > 1 ? {'aria-labelledby': 'fl-t-' + t.id} : {'aria-label': t.label + ' example'})} hidden={tabs.length > 1 && tab !== t.id} className="fl-pane">
        <p className="fl-blurb">{t.blurb}</p>
        {t.id === 'python' && <PythonDemo />}{t.id === 'data' && <DataDemo />}{t.id === 'workflow' && <WorkflowDemo />}{t.id === 'ai' && <AiDemo />}
      </div>)}
    </div>
  );
}

function PythonDemo() {
  const [prices, setPrices] = useState('250, 450, 300'), [gst, setGst] = useState(18), [res, setRes] = useState<ReturnType<typeof runPython> | null>(null);
  const live = runPython(prices, gst);
  return (
    <div className="fl-grid">
      <div>
        <label className="fl-f">Prices (rupees, separated by commas)<input value={prices} onChange={e => { setPrices(e.target.value); setRes(null); }} inputMode="decimal" aria-describedby="fl-py-err" /></label>
        <label className="fl-f">GST rate<select value={gst} onChange={e => { setGst(+e.target.value); setRes(null); }}>{GST_RATES.map(r => <option key={r} value={r}>{r}%</option>)}</select></label>
        <button className="fl-run" type="button" onClick={() => setRes(live)}>Run the code</button>
        <p className="fl-note">A prepared example. It runs in your browser and nothing is sent anywhere.</p>
      </div>
      <div>
        <pre className="fl-code" aria-label="Python code">{live.ok ? live.code : 'def total(prices, gst=0.18):\n    return round(sum(prices) * (1 + gst), 2)'}</pre>
        <div className="fl-out" role="status" id="fl-py-err" aria-live="polite">{res ? (res.ok ? `Output: ${res.output}` : res.error) : !live.ok ? live.error : 'Press "Run the code" to see the output.'}</div>
      </div>
    </div>
  );
}

function DataDemo() {
  const [month, setMonth] = useState(2), [shown, setShown] = useState([true, true, true]), v = dataView(month, shown), max = 100;
  return (
    <div className="fl-grid">
      <div>
        <fieldset className="fl-set"><legend>Month</legend>{SAMPLE.months.map((m, i) => <label key={m}><input type="radio" name="fl-month" checked={month === i} onChange={() => setMonth(i)} /> {m}</label>)}</fieldset>
        <fieldset className="fl-set"><legend>Branches</legend>{SAMPLE.branches.map((b, i) => <label key={b}><input type="checkbox" checked={shown[i]} onChange={e => setShown(shown.map((x, k) => (k === i ? e.target.checked : x)))} /> {b}</label>)}</fieldset>
        <p className="fl-note">Sample numbers (thousands of rupees) for illustration. They describe no real business.</p>
      </div>
      <div>
        <div className="fl-kpis" role="status" aria-live="polite">
          <div><small>Total</small><b>{v.total}</b></div>
          <div><small>Top branch</small><b>{v.best}</b></div>
          <div><small>Change on previous month</small><b>{v.changePct === null ? 'n/a' : `${v.changePct > 0 ? '+' : ''}${v.changePct}%`}</b></div>
        </div>
        <ul className="fl-bars" aria-label={`Sales by branch, ${SAMPLE.months[month]}`}>
          {v.rows.map(r => <li key={r.branch} className={r.shown ? '' : 'off'}><span>{r.branch}</span><i style={{width: r.shown ? (r.value / max) * 100 + '%' : '0%'}} /><b>{r.shown ? r.value : 'hidden'}</b></li>)}
        </ul>
      </div>
    </div>
  );
}

function WorkflowDemo() {
  const [phone, setPhone] = useState(true), [shown, setShown] = useState(0), run = runWorkflow(phone), done = shown >= run.steps.length;
  return (
    <div className="fl-grid">
      <div>
        <label className="fl-chk"><input type="checkbox" checked={phone} onChange={e => { setPhone(e.target.checked); setShown(0); }} /> The visitor entered a phone number</label>
        <div className="fl-btns"><button className="fl-run" type="button" onClick={() => setShown(s => Math.min(s + 1, run.steps.length))} disabled={done}>{shown === 0 ? 'Start the workflow' : 'Next step'}</button><button className="fl-ghost" type="button" onClick={() => setShown(0)}>Reset</button></div>
        <p className="fl-note">A simulated workflow to show the idea of automation. No message is sent and nothing is stored.</p>
      </div>
      <div>
        <ol className="fl-flow" aria-live="polite">
          {run.steps.slice(0, shown).map((s, i) => <li key={i} className={s.state}><b>{s.label}</b><span>{s.state === 'done' ? 'Done' : s.state === 'stopped' ? 'Stopped' : 'Not run'}. {s.detail}</span></li>)}
          {shown === 0 && <li className="idle"><b>Not started</b><span>Press &ldquo;Start the workflow&rdquo;.</span></li>}
        </ol>
        {done && <p className="fl-out" role="status">{run.outcome}</p>}
      </div>
    </div>
  );
}

function AiDemo() {
  const [checked, setChecked] = useState<Record<string, boolean>>({}), n = Object.keys(checked).length;
  return (
    <div>
      <p className="fl-ask"><b>Prompt:</b> {AI_PROMPT}</p>
      <table className="fl-table"><caption>December and November sales by branch (sample, thousands of rupees)</caption><thead><tr><th scope="col">Branch</th><th scope="col">November</th><th scope="col">December</th></tr></thead>
        <tbody>{SAMPLE.branches.map((b, i) => <tr key={b}><th scope="row">{b}</th><td>{SAMPLE.sales[1][i]}</td><td>{SAMPLE.sales[2][i]}</td></tr>)}</tbody></table>
      <p className="fl-ask"><b>AI-style answer:</b> {AI_ANSWER_INTRO}</p>
      <ul className="fl-claims">
        {AI_CLAIMS.map(c => { const r = checked[c.id] ? c.evaluate() : null; return (
          <li key={c.id}><span>{c.text}</span>
            {!r ? <button type="button" className="fl-ghost" onClick={() => setChecked({...checked, [c.id]: true})}>Check against the table</button>
              : <p className={'fl-verdict ' + (r.holds ? 'ok' : 'bad')} role="status"><b>{r.holds ? 'Holds.' : 'Does not hold.'}</b> {r.evidence}</p>}</li>); })}
      </ul>
      <p className="fl-note">{n === AI_CLAIMS.length ? 'Checking every statement against the data is the habit that matters: a fluent answer can still be wrong.' : `${n} of ${AI_CLAIMS.length} checked.`} This is a prepared example; no AI service is used.</p>
    </div>
  );
}
