'use client';
import {useEffect, useMemo, useState} from 'react';
import {useParams} from 'next/navigation';
import '../enrol.css';
import {PolicyReview} from '@/app/policy-review';
import {ACK_STATEMENT} from '@/lib/policy-content';

const inr = (n: number) => '₹' + Number(n || 0).toLocaleString('en-IN');
const day = (ms: number) => new Date(ms).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric'});

/** Enrol in a course online: your details, batch, how to pay, and the gateway. Nothing is created until the payment is confirmed. */
export default function Enrol() {
  const {id} = useParams<{id: string}>();
  const [d, setD] = useState<any>(null), [state, setState] = useState<'loading' | 'off' | 'missing' | 'ok'>('loading'), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const [f, setF] = useState({name: '', email: '', phone: '', place: '', audience: 'college', batchId: '', planId: '', provider: '', agree: false, capacity: 'self', policyOk: false, website: ''});
  useEffect(() => {
    fetch('/api/enrol?op=course&id=' + encodeURIComponent(String(id)), {cache: 'no-store'}).then(async r => {
      if (r.status === 404) { const j = await r.json().catch(() => ({})); setState(/not open for online/i.test(j.error || '') ? 'missing' : 'off'); return; }
      const j = await r.json(); setD(j); setState('ok'); setF(x => ({...x, batchId: j.batches[0]?.id || '', provider: j.providers[0]?.id || ''}));
    }).catch(() => setState('off'));
  }, [id]);
  const set = (k: string, v: unknown) => setF(x => ({...x, [k]: v}));
  const plan = useMemo(() => d?.plans.find((p: any) => p.id === f.planId), [d, f.planId]);
  if (state === 'loading') return <main id="main" className="en"><p role="status">Loading…</p></main>;
  if (state !== 'ok') return <main id="main" className="en"><div className="en-card en-center"><h1>{state === 'missing' ? 'This course is not open for online enrolment' : 'Online enrolment is not open yet'}</h1><p className="en-sub">Please talk to our counsellors and they will enrol you.</p><div className="en-actions"><a className="en-btn" href="/school/contact">Contact us</a><a className="en-btn sec" href="/school">Back to the school</a></div></div></main>;
  const pay = plan ? plan.first_payment : d.fee, gstOn = d.gst.percent > 0, base = gstOn ? Math.round(d.fee * 100 / (100 + d.gst.percent)) : d.fee, gst = d.fee - base;
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const r = await fetch('/api/enrol', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'start', courseId: d.course.id, ...f, policyAccepted: d.policyRequired ? f.policyOk : undefined})});
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Something went wrong. Please try again.');
      location.assign(j.checkoutUrl);
    } catch (x) { setErr((x as Error).message); setBusy(false); }
  }
  return (
    <main id="main" className="en">
      <h1>Enrol in {d.course.title}</h1>
      <p className="en-sub">Four short steps: your details, your batch, how you will pay, and the payment page.</p>
      {d.mode === 'mock' && <p className="en-test" role="note"><span aria-hidden="true">⚠️</span><span><b>Test mode.</b> The payment page is a practice one. No money is charged, and the gateways below are simulated.</span></p>}
      <form onSubmit={submit} className="en-grid">
        <div>
          <section className="en-card"><h2>1. Your details</h2>
            <div className="en-fields">
              <label className="en-f">Full name<input type="text" required minLength={2} maxLength={80} autoComplete="name" value={f.name} onChange={e => set('name', e.target.value)} /></label>
              <label className="en-f">Email<input type="email" required maxLength={160} autoComplete="email" value={f.email} onChange={e => set('email', e.target.value)} /></label>
              <label className="en-f">Phone<input type="tel" required inputMode="numeric" maxLength={15} autoComplete="tel" value={f.phone} onChange={e => set('phone', e.target.value)} /></label>
              <label className="en-f">Town or city<input type="text" maxLength={60} autoComplete="address-level2" value={f.place} onChange={e => set('place', e.target.value)} /></label>
              <label className="en-f wide">I am a<select value={f.audience} onChange={e => set('audience', e.target.value)}><option value="school">School student</option><option value="college">College student</option><option value="professional">Working professional</option></select></label>
              <label style={{position: 'absolute', left: '-9999px'}} aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" value={f.website} onChange={e => set('website', e.target.value)} /></label>
            </div>
          </section>
          <section className="en-card"><h2>2. Choose your batch</h2>
            {d.batches.length === 0 ? <p>No batch is open for booking right now. Please <a href="/school/contact">contact us</a> and we will tell you the next start date.</p> :
              <div className="en-opts" role="radiogroup" aria-label="Batch">{d.batches.map((b: any) => <label className="en-opt" key={b.id}><input type="radio" name="batch" checked={f.batchId === b.id} onChange={() => set('batchId', b.id)} /><span><b>{b.code} · {b.mode === 'online' ? 'Online' : 'Classroom'}</b><small>Starts {day(b.starts_on)}</small></span><span className="en-amt">{b.seats} seat{b.seats === 1 ? '' : 's'} left</span></label>)}</div>}
          </section>
          <section className="en-card"><h2>3. How would you like to pay?</h2>
            <div className="en-opts" role="radiogroup" aria-label="Payment plan">
              <label className="en-opt"><input type="radio" name="plan" checked={!f.planId} onChange={() => set('planId', '')} /><span><b>Pay in full</b><small>One payment today</small></span><span className="en-amt">{inr(d.fee)}</span></label>
              {d.plans.map((p: any) => <label className="en-opt" key={p.id}><input type="radio" name="plan" checked={f.planId === p.id} onChange={() => set('planId', p.id)} /><span><b>{p.name}</b><small>{p.instalments} instalments{p.down_payment_percent ? `, ${p.down_payment_percent}% first` : ''}, every {p.interval_days} days</small></span><span className="en-amt">{inr(p.first_payment)} today</span></label>)}
            </div>
          </section>
          <section className="en-card"><h2>4. Pay with</h2>
            <div className="en-opts" role="radiogroup" aria-label="Payment gateway">{d.providers.map((p: any) => <label className="en-opt" key={p.id}><input type="radio" name="provider" checked={f.provider === p.id} onChange={() => set('provider', p.id)} /><span><b>{p.label}</b><small>{p.note}</small></span><span /></label>)}</div>
          </section>
          {d.policyRequired && d.policy && <PolicyReview policy={d.policy} statement={ACK_STATEMENT} agree={f.policyOk} onAgree={v => set('policyOk', v)} capacity={f.capacity} onCapacity={v => set('capacity', v)} courseId={d.course.id} />}
        </div>
        <aside className="en-card en-sum" aria-label="Your order">
          <h2>Your order</h2>
          <dl>
            <div className="row"><dt>Course fee</dt><dd>{inr(base)}</dd></div>
            {gstOn && <div className="row"><dt>GST ({d.gst.percent}%, included)</dt><dd>{inr(gst)}</dd></div>}
            <div className="row total"><dt>Total</dt><dd>{inr(d.fee)}</dd></div>
            <div className="row pay"><dt>{plan ? 'Pay today (first instalment)' : 'Pay today'}</dt><dd><b>{inr(pay)}</b></dd></div>
          </dl>
          <label className="en-check"><input type="checkbox" required checked={f.agree} onChange={e => set('agree', e.target.checked)} /><span>I agree to the <a href="/school/privacy" target="_blank" rel="noopener">privacy notice</a> and the <a href="/terms" target="_blank" rel="noopener">terms of service</a>, and that my details are used to create my learner account.</span></label>
          {err && <p className="en-err" role="alert">{err}</p>}
          <button className="en-btn" type="submit" disabled={busy || !f.batchId && d.batches.length > 0}>{busy ? 'Taking you to the payment page…' : `Continue to pay ${inr(pay)}`}</button>
          <p className="en-sub" style={{margin: '12px 0 0', fontSize: '.85rem'}}>We create your learner account and send you a link to set your password once the payment is confirmed.</p>
        </aside>
      </form>
    </main>
  );
}
