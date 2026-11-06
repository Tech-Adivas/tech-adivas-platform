'use client';
import {Fragment, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {api} from '@/app/portal-kit';
import './interactive-unit.css';

type Any = any;
const inr = (n: number) => '₹' + Number(n).toLocaleString('en-IN');
const calm = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function Ring({done, total}: {done: number; total: number}) {
  const pct = total ? Math.round(100 * done / total) : 0, r = 34, c = 2 * Math.PI * r;
  return <div className="iu-ring" role="img" aria-label={`${pct}% complete: ${done} of ${total} parts done`}>
    <svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r={r} className="bg" /><circle cx="40" cy="40" r={r} className="fg" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} transform="rotate(-90 40 40)" /></svg>
    <b>{pct}%</b></div>;
}

function useCount(target: number) {
  const [v, setV] = useState(target), from = useRef(target);
  useEffect(() => {
    if (calm() || from.current === target) { setV(target); from.current = target; return; }
    const a = from.current, t0 = performance.now(); let raf = 0;
    const tick = (t: number) => { const p = Math.min(1, (t - t0) / 650), e = 1 - Math.pow(1 - p, 3); setV(Math.round(a + (target - a) * e)); if (p < 1) raf = requestAnimationFrame(tick); else from.current = target; };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [target]);
  return v;
}
const Num = ({n}: {n: number}) => <span>{inr(useCount(n))}</span>;

function Walkthrough({b, state, onSeen}: {b: Any; state: Any; onSeen: (i: number) => void}) {
  const seen = (i: number) => !!state[`${b.id}/s${i}`]?.correct;
  const first = useMemo(() => { const k = b.steps.findIndex((_: Any, i: number) => !seen(i)); return k < 0 ? b.steps.length - 1 : k; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [i, setI] = useState(first), [play, setPlay] = useState(false);
  const step = b.steps[i], total = (cols: number[]) => cols.reduce((n, c) => n + b.columns[c].rows.reduce((m: number, r: string) => m + (step.values[r] || 0), 0), 0);
  const left = b.balance ? total(b.balance.left) : 0, right = b.balance ? total(b.balance.right) : 0;
  useEffect(() => { if (!seen(i)) onSeen(i); }, [i]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!play) return; if (i >= b.steps.length - 1) { setPlay(false); return; } const t = setTimeout(() => setI(i + 1), 7500); return () => clearTimeout(t); }, [play, i, b.steps.length]);
  const go = (n: number) => { setPlay(false); setI(Math.max(0, Math.min(b.steps.length - 1, n))); };
  return <div className="iu-walk" onKeyDown={e => { if (e.key === 'ArrowRight') go(i + 1); if (e.key === 'ArrowLeft') go(i - 1); }}>
    <div className="iu-eq" role="group" aria-label={b.title}>
      {b.columns.map((c: Any, ci: Any) => <Fragment key={c.title}>
        {ci > 0 && <div className="iu-op" aria-hidden="true">{b.balance && ci === 1 ? '=' : '+'}</div>}
        <section key={c.title} className="iu-col"><h4>{c.title}</h4>
          {c.rows.map((r: string) => <div key={r} className={'iu-row' + (step.hit?.includes(r) ? ' hit' : '')}><span>{r}</span><Num n={step.values[r] || 0} /></div>)}
          <div className="iu-tot"><span>Total</span><Num n={c.rows.reduce((n: number, r: string) => n + (step.values[r] || 0), 0)} /></div></section></Fragment>)}
    </div>
    {b.balance && <p className={'iu-bal' + (left === right && left > 0 ? ' ok' : '')} aria-live="polite">{left > 0 ? (left === right ? `Balanced: ${inr(left)} = ${inr(right)}` : 'Not balanced') : 'Nothing recorded yet'}</p>}
    <p className="iu-say" aria-live="polite">{step.say}</p>
    <div className="iu-dots" role="group" aria-label="Steps">{b.steps.map((_: Any, k: number) => <button key={k} type="button" className={(k === i ? 'now ' : '') + (seen(k) ? 'seen' : '')} aria-label={`Step ${k + 1}${seen(k) ? ', seen' : ''}`} aria-current={k === i ? 'step' : undefined} onClick={() => go(k)} />)}</div>
    <div className="iu-ctl"><button type="button" onClick={() => go(i - 1)} disabled={i === 0}>Back</button>
      <button type="button" className="primary" aria-pressed={play} onClick={() => { if (i >= b.steps.length - 1) { setI(0); setPlay(true); } else setPlay(!play); }}>{play ? 'Pause' : i >= b.steps.length - 1 ? 'Replay' : 'Play'}</button>
      <button type="button" onClick={() => go(i + 1)} disabled={i >= b.steps.length - 1}>Next step</button><span className="iu-n">Step {i + 1} of {b.steps.length}</span></div>
    <details className="iu-trans"><summary>Read the full text</summary><ol>{b.steps.map((s: Any, k: number) => <li key={k}>{s.say}</li>)}</ol></details>
  </div>;
}

type Send = (blockId: string, itemId: string, choice: string) => Promise<Any>;

function TAccounts({b, state, send}: {b: Any; state: Any; send: Send}) {
  const [msg, setMsg] = useState<Record<string, string>>({}), [shake, setShake] = useState('');
  const pick = async (t: Any, a: Any, side: string) => {
    const id = `${t.id}.${a.id}`;
    try { const r = await send(b.id, id, side); if (!r.correct) { setMsg(m => ({...m, [id]: r.nudge})); setShake(id); setTimeout(() => setShake(''), 500); } else setMsg(m => ({...m, [id]: ''})); }
    catch (e) { setMsg(m => ({...m, [id]: (e as Error).message})); }
  };
  return <div className="iu-t">
    {b.rules && <details open><summary>The three golden rules</summary><ul>{b.rules.map((r: string) => <li key={r}>{r}</li>)}</ul></details>}
    {b.items.map((t: Any, ti: number) => <section key={t.id} className="iu-tx" aria-labelledby={`tx-${t.id}`}>
      <h4 id={`tx-${t.id}`}>Transaction {ti + 1}</h4><p className="iu-txsay">{t.say} <b>{inr(t.amount)}</b></p>
      <div className="iu-accts">{t.accounts.map((a: Any) => { const id = `${t.id}.${a.id}`, st = state[`${b.id}/${id}`], ok = !!st?.correct;
        return <div key={a.id} className={'iu-acct' + (shake === id ? ' shake' : '') + (ok ? ' ok' : '')}>
          <h5>{a.name} <small>({a.type})</small></h5>
          <div className="iu-tbody"><div><b>Debit</b>{ok && st.choice === 'Debit' && <span className="iu-amt">{inr(t.amount)}</span>}</div><div><b>Credit</b>{ok && st.choice === 'Credit' && <span className="iu-amt">{inr(t.amount)}</span>}</div></div>
          {ok ? <p className="iu-why ok">✓ {st.why}</p> : <><div className="iu-pick" role="group" aria-label={`Choose a side for ${a.name}`}>{['Debit', 'Credit'].map(s => <button key={s} type="button" onClick={() => pick(t, a, s)}>{s}</button>)}</div>
            {msg[id] && <p className="iu-why bad" role="alert">{msg[id]}</p>}</>}
        </div>; })}</div></section>)}
  </div>;
}

function Sort({b, state, send}: {b: Any; state: Any; send: Send}) {
  const [msg, setMsg] = useState<Record<string, string>>({});
  const pick = async (it: Any, k: number) => { try { const r = await send(b.id, it.id, String(k)); setMsg(m => ({...m, [it.id]: r.correct ? '' : r.nudge})); } catch (e) { setMsg(m => ({...m, [it.id]: (e as Error).message})); } };
  return <ul className="iu-sort">{b.items.map((it: Any) => { const st = state[`${b.id}/${it.id}`], ok = !!st?.correct;
    return <li key={it.id} className={ok ? 'ok' : ''}><span className="n" id={`s-${it.id}`}>{it.name}</span>
      {ok ? <><b className="chip">{b.choices[Number(st.choice)]} ✓</b><span className="iu-why ok">{st.why}</span></> : <div className="iu-pick" role="group" aria-labelledby={`s-${it.id}`}>{b.choices.map((c: string, k: number) => <button key={c} type="button" onClick={() => pick(it, k)}>{c}</button>)}</div>}
      {!ok && msg[it.id] && <span className="iu-why bad" role="alert">{msg[it.id]}</span>}</li>; })}</ul>;
}

function Check({b, state, send, pass}: {b: Any; state: Any; send: Send; pass: number}) {
  const [sel, setSel] = useState<Record<string, string>>({}), [msg, setMsg] = useState<Record<string, string>>({});
  const firstOk = b.items.filter((q: Any) => state[`${b.id}/${q.id}`]?.firstTry).length, answered = b.items.filter((q: Any) => state[`${b.id}/${q.id}`]?.correct).length;
  const all = answered === b.items.length, pct = Math.round(100 * firstOk / b.items.length);
  const submit = async (q: Any) => { try { const r = await send(b.id, q.id, sel[q.id]); setMsg(m => ({...m, [q.id]: r.correct ? '' : r.nudge})); } catch (e) { setMsg(m => ({...m, [q.id]: (e as Error).message})); } };
  return <div className="iu-quiz">
    {b.items.map((q: Any, qi: number) => { const st = state[`${b.id}/${q.id}`], ok = !!st?.correct;
      return <fieldset key={q.id} className={'iu-q' + (ok ? ' ok' : '')} disabled={ok}><legend>{qi + 1}. {q.q}</legend>
        {q.options.map((o: string, k: number) => <label key={k} className={ok && String(k) === st.choice ? 'right' : ''}><input type="radio" name={q.id} value={k} checked={(ok ? st.choice : sel[q.id]) === String(k)} onChange={() => setSel(s => ({...s, [q.id]: String(k)}))} />{o}</label>)}
        {ok ? <p className="iu-why ok">✓ {st.why}{st.firstTry ? '' : ' (not on your first try)'}</p> : <div className="iu-ctl"><button type="button" className="primary" disabled={sel[q.id] === undefined} onClick={() => submit(q)}>Check answer</button></div>}
        {!ok && msg[q.id] && <p className="iu-why bad" role="alert">{msg[q.id]}</p>}</fieldset>; })}
    {all && <div className={'iu-score ' + (pct >= pass ? 'ok' : 'bad')} role="status"><b>{pct}%</b><span>of the questions right on the first try ({firstOk} of {b.items.length}). {pct >= pass ? 'That passes this check.' : `The pass mark is ${pass}%. Review the reasons above, then look at the weaker parts of this unit again.`}</span></div>}
  </div>;
}

export function InteractiveUnit({courseId, data}: {courseId: string; data: Any}) {
  const {unit} = data;
  const [state, setState] = useState<Any>(data.state), [summary, setSummary] = useState<Any>(data.summary), [cur, setCur] = useState(() => { const k = data.summary.blocks.findIndex((b: Any) => !b.complete); return k < 0 ? 0 : k; });
  const [err, setErr] = useState('');
  const top = useRef<HTMLDivElement>(null);
  const merge = useCallback((blockId: string, itemId: string, r: Any) => {
    setState((s: Any) => ({...s, [`${blockId}/${itemId}`]: {...(s[`${blockId}/${itemId}`] || {}), correct: !!r.correct, attempts: r.attempts ?? (s[`${blockId}/${itemId}`]?.attempts || 0), choice: r.choice ?? s[`${blockId}/${itemId}`]?.choice, why: r.why, firstTry: s[`${blockId}/${itemId}`]?.firstTry ?? (!!r.correct && (r.attempts ?? 1) === 1)}}));
    if (r.summary) setSummary(r.summary);
  }, []);
  const send: Send = async (blockId, itemId, choice) => { const r = await api('/api/learn', {action: 'unit-answer', courseId, unitId: unit.id, blockId, itemId, choice}); merge(blockId, itemId, {...r, choice}); return r; };
  const seen = async (blockId: string, i: number) => { try { const r = await api('/api/learn', {action: 'unit-step', courseId, unitId: unit.id, blockId, step: i}); setState((s: Any) => ({...s, [`${blockId}/s${i}`]: {correct: true, firstTry: true, attempts: 1, choice: 'seen'}})); setSummary(r.summary); } catch (e) { setErr((e as Error).message); } };
  const blocks = unit.blocks, sb = (id: string) => summary.blocks.find((b: Any) => b.id === id);
  const move = (n: number) => { setCur(n); setTimeout(() => top.current?.scrollIntoView({behavior: calm() ? 'auto' : 'smooth', block: 'start'}), 30); };
  const b = blocks[cur];
  return <div className="iu" ref={top}>
    <header className="iu-hero">
      <div><p className="iu-eyebrow">Week {unit.week} · Interactive unit · about {unit.minutes} minutes</p><h1>{unit.title}</h1><p>{unit.intro}</p>
        <p className="iu-save">Your progress is saved after every step, so you can stop and continue later.</p></div>
      <Ring done={summary.done} total={summary.total} />
    </header>
    {summary.complete && <div className={'iu-done' + (summary.passed ? '' : ' soft')} role="status"><b>{summary.passed ? 'Unit complete. Well done.' : 'Unit finished. Revisit the weaker parts.'}</b> You have worked through every part.</div>}
    <nav className="iu-nav" aria-label="Parts of this unit"><ol>{blocks.map((x: Any, k: number) => { const s = sb(x.id); return <li key={x.id}><button type="button" className={(k === cur ? 'now ' : '') + (s?.complete ? 'done' : '')} aria-current={k === cur ? 'step' : undefined} onClick={() => move(k)}>
      <span className="dot" aria-hidden="true">{s?.complete ? '✓' : k + 1}</span><span>{x.title}</span><small>{s?.done}/{s?.total}</small></button></li>; })}</ol></nav>
    {err && <p className="iu-why bad" role="alert">{err}</p>}
    <section className="iu-stage" key={b.id} aria-labelledby="iu-bt"><h2 id="iu-bt">{b.title}</h2>
      {b.kind === 'walkthrough' && <Walkthrough b={b} state={state} onSeen={i => seen(b.id, i)} />}
      {b.kind === 'taccounts' && <TAccounts b={b} state={state} send={send} />}
      {b.kind === 'sort' && <Sort b={b} state={state} send={send} />}
      {b.kind === 'quiz' && <Check b={b} state={state} send={send} pass={unit.passPercent} />}
      <div className="iu-ctl end"><button type="button" onClick={() => move(cur - 1)} disabled={cur === 0}>Previous part</button>
        {cur < blocks.length - 1 ? <button type="button" className="primary" onClick={() => move(cur + 1)}>{sb(b.id)?.complete ? 'Next part' : 'Skip to next part'}</button> : <a className="iu-link" href={`/learn/course/${encodeURIComponent(courseId)}`}>Back to the course</a>}</div>
    </section>
  </div>;
}
