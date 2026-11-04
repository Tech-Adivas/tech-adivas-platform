'use client';
import {useEffect, useState} from 'react';
import '../../school/enrol/enrol.css';

const inr = (n: number) => '₹' + Number(n || 0).toLocaleString('en-IN');

/** A stand-in for a payment gateway's hosted page. It plays the gateway: pay, fail or cancel, and it sends the signed notification a real gateway would. */
export default function MockCheckout() {
  const [o, setO] = useState<any>(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const [order] = useState(() => (typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('order') || ''));
  useEffect(() => { fetch('/api/enrol?op=order&id=' + encodeURIComponent(order), {cache: 'no-store'}).then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(r.status === 404 ? 'This payment page is not available.' : j.error); setO(j); }).catch(e => setErr(e.message)); }, [order]);
  async function go(outcome: 'success' | 'failed' | 'cancelled') {
    setBusy(true); setErr('');
    try { const r = await fetch('/api/enrol', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'mock-pay', orderId: order, outcome})}); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Something went wrong.'); location.assign('/school/enrol/result?order=' + encodeURIComponent(order)); }
    catch (e) { setErr((e as Error).message); setBusy(false); }
  }
  if (err && !o) return <main id="main" className="en"><p className="en-err" role="alert">{err}</p></main>;
  if (!o) return <main id="main" className="en"><p role="status">Loading…</p></main>;
  const closed = o.status !== 'created' || o.expired;
  return (
    <main id="main" className="en">
      <p className="en-test" role="note"><span aria-hidden="true">⚠️</span><span><b>Practice payment page.</b> This only imitates {o.provider_label}. No money is charged.</span></p>
      <div className="en-hosted">
        <header><b>{o.provider_label}</b><span>Secure checkout (test)</span></header>
        <div className="body">
          <p style={{margin: '0 0 4px', color: '#6b6480'}}>Paying ADIVAS School of Future Technologies</p>
          <p style={{margin: '0 0 16px', fontSize: '2rem', fontWeight: 700}}>{inr(o.amount)}</p>
          <div className="en-sum"><dl>
            <div className="row"><dt>For</dt><dd>{o.course}{o.batch ? ` · ${o.batch}` : ''}</dd></div>
            <div className="row"><dt>Learner</dt><dd>{o.name}</dd></div>
            <div className="row"><dt>Email</dt><dd>{o.email}</dd></div>
          </dl></div>
          <p className="en-ref">Order {o.provider_order_id}</p>
          {err && <p className="en-err" role="alert">{err}</p>}
          {closed ? <p className="en-err" role="status">{o.expired ? 'This payment page has expired.' : 'This payment is already complete.'} <a href="/school/enrol/result?order=" onClick={e => { e.preventDefault(); location.assign('/school/enrol/result?order=' + encodeURIComponent(order)); }}>See the result</a></p> :
            <div className="en-actions"><button className="en-btn" disabled={busy} onClick={() => go('success')}>{busy ? 'Processing…' : `Pay ${inr(o.amount)} (test)`}</button><button className="en-btn sec" disabled={busy} onClick={() => go('failed')}>Simulate a failed payment</button><button className="en-btn sec" disabled={busy} onClick={() => go('cancelled')}>Cancel and go back</button></div>}
        </div>
      </div>
    </main>
  );
}
