'use client';
import {useEffect, useState} from 'react';
import '../enrol.css';

/** What happened to a payment: enrolled, not completed, or waiting for a person. */
export default function EnrolResult() {
  const [o, setO] = useState<any>(null), [err, setErr] = useState('');
  const [order] = useState(() => (typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('order') || ''));
  useEffect(() => {
    let tries = 0, stop = false;
    const poll = () => fetch('/api/enrol?op=order&id=' + encodeURIComponent(order), {cache: 'no-store'}).then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error('We could not find that payment.'); if (stop) return; setO(j); if (['processing'].includes(j.status) && tries++ < 8) setTimeout(poll, 1500); }).catch(e => setErr(e.message));
    void poll(); return () => { stop = true; };
  }, [order]);
  if (err) return <main id="main" className="en"><p className="en-err" role="alert">{err}</p></main>;
  if (!o) return <main id="main" className="en"><p role="status">Checking your payment…</p></main>;
  const inr = (n: number) => '₹' + Number(n || 0).toLocaleString('en-IN');
  const paid = o.status === 'paid', review = o.status === 'review';
  return (
    <main id="main" className="en"><div className="en-card en-center">
      <p className="en-big" aria-hidden="true">{paid ? '🎉' : review ? '⏳' : '⚠️'}</p>
      <h1>{paid ? 'You are enrolled' : review ? 'We have your payment' : o.status === 'cancelled' ? 'Payment cancelled' : o.status === 'failed' ? 'Payment not completed' : 'Checking your payment…'}</h1>
      {paid && <><p className="en-sub">Thank you, {o.name}. {inr(o.amount)} received for <b>{o.course}</b>{o.batch ? ` (batch ${o.batch})` : ''}.</p>
        <div className="en-sum"><dl><div className="row"><dt>Receipt</dt><dd>{o.receipt_no}</dd></div><div className="row"><dt>Invoice</dt><dd>{o.invoice_no}</dd></div><div className="row"><dt>Email</dt><dd>{o.email}</dd></div></dl></div>
        <p>We have sent a link to <b>{o.email}</b> to set your password. After that, sign in to see your batch, your classes and your fees.</p>
        <div className="en-actions"><a className="en-btn" href="/learn">Go to sign in</a><a className="en-btn sec" href="/school">Back to the school</a></div></>}
      {review && <><p className="en-sub">Your payment of {inr(o.amount)} went through, but one step needs our team: {o.failure || 'we are confirming your seat'}.</p><p>You do not need to pay again. We will contact you at <b>{o.email}</b> shortly. Please keep this reference: <b>{o.provider_order_id}</b>.</p><div className="en-actions"><a className="en-btn sec" href="/school/contact">Contact us</a></div></>}
      {!paid && !review && <><p className="en-sub">{o.status === 'cancelled' ? 'You cancelled the payment. Nothing was charged and nothing was created.' : o.status === 'failed' ? 'The payment did not go through. Nothing was charged and nothing was created.' : 'Please wait a moment.'}</p><div className="en-actions"><a className="en-btn" href="/school">Choose a course again</a></div></>}
    </div></main>
  );
}
