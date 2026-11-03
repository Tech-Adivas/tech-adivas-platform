'use client';
import {useEffect, useState} from 'react';

async function call(url: string, body?: unknown) {
  const r = await fetch(url, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {cache: 'no-store'});
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || 'Request failed');
  return j;
}

export default function FeesPage() {
  const [data, setData] = useState<any>(null);
  const [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null);
  const [denied, setDenied] = useState(false);
  const load = () => call('/api/fees?op=schedule').then(setData).catch(e => { if (/permission|Sign in/i.test(e.message)) setDenied(true); else setMsg({t: 'err', m: e.message}); });
  useEffect(() => { void load(); }, []);
  const run = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); setMsg({t: 'ok', m: ok}); await load(); } catch (e) { setMsg({t: 'err', m: (e as Error).message}); } };

  if (denied) return <main id="main" className="st"><h1>Fees</h1><p role="alert">You do not have access to fee management. Fees are restricted to authorised finance and administration staff.</p></main>;
  if (!data) return <main id="main" className="st"><h1>Fees</h1><p role="status">{msg?.m || 'Loading…'}</p></main>;
  return (
    <main id="main" className="st">
      <h1>Fee schedule</h1>
      <p>Internal. Changes are proposals that a different authorised person must approve. Every view and change is audited.</p>
      {msg && <p className={'st-msg ' + msg.t} role={msg.t === 'err' ? 'alert' : 'status'}>{msg.m}</p>}

      <h2>Pending proposals</h2>
      {!data.proposals.length ? <p>No proposals waiting for approval.</p> : <div className="st-wrap"><table><thead><tr><th scope="col">Course</th><th scope="col">Proposed (₹)</th><th scope="col">Reason</th><th scope="col">Decision</th></tr></thead><tbody>
        {data.proposals.map((p: any) => <tr key={p.id}><td>{p.title}</td><td>{p.proposed_amount.toLocaleString('en-IN')}</td><td>{p.reason}</td><td>
          <button onClick={() => run(() => call('/api/fees', {action: 'decide', proposalId: p.id, approve: true}), 'Fee approved and applied.')}>Approve</button>{' '}
          <button className="sec" onClick={() => run(() => call('/api/fees', {action: 'decide', proposalId: p.id, approve: false}), 'Proposal rejected.')}>Reject</button></td></tr>)}
      </tbody></table></div>}

      <h2>Current approved fees</h2>
      <div className="st-wrap"><table><thead><tr><th scope="col">Course</th><th scope="col">Fee (₹)</th><th scope="col">Propose a change</th></tr></thead><tbody>
        {data.fees.map((f: any) => <tr key={f.course_id}><td>{f.title}</td><td>{f.amount.toLocaleString('en-IN')}</td><td>
          <form className="inline" onSubmit={e => { e.preventDefault(); const x = new FormData(e.currentTarget); void run(() => call('/api/fees', {action: 'propose', courseId: f.course_id, amount: Number(x.get('amount')), reason: x.get('reason')}), 'Proposal submitted for approval.'); e.currentTarget.reset(); }}>
            <label><span className="sr-only">New amount for {f.title}</span><input name="amount" type="number" min={0} max={1000000} step={1} required placeholder="New ₹" /></label>{' '}
            <label><span className="sr-only">Reason</span><input name="reason" required minLength={10} maxLength={500} placeholder="Reason (min 10 characters)" /></label>{' '}
            <button>Propose</button></form></td></tr>)}
      </tbody></table></div>
    </main>
  );
}
