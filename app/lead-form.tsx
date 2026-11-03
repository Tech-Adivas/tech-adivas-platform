'use client';
import {useState} from 'react';

const types = [
  {id: 'fee_request', label: 'Request course fee details'},
  {id: 'demo', label: 'Book a free demo class'},
  {id: 'counselling', label: 'Book career counselling'},
  {id: 'callback', label: 'Request a callback'},
  {id: 'enquiry', label: 'Ask a question'},
];

/** Public enquiry form. Fees are never shown here: a counsellor shares them. Consent is required and recorded. */
export function LeadForm({courseId, courseTitle}: {courseId?: string; courseTitle?: string}) {
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const [error, setError] = useState('');
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState('busy'); setError('');
    const p = new URLSearchParams(location.search);
    const source = [p.get('utm_source'), p.get('utm_campaign')].filter(Boolean).join('/');
    try {
      const r = await fetch('/api/leads', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({
        action: 'create', courseId, requestType: f.get('type'), name: f.get('name'), phone: f.get('phone'), email: f.get('email'), contactPref: f.get('pref'),
        message: f.get('message'), consent: f.get('consent') === 'on', website: f.get('website'), source})});
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Please try again.');
      setState('done');
    } catch (err) { setError(err instanceof Error ? err.message : 'Please try again.'); setState('idle'); }
  }
  if (state === 'done') return <div className="lf lf-done" role="status"><h3>Thank you. We have your request.</h3><p>A counsellor will contact you{courseTitle ? ` about ${courseTitle}` : ''} using your preferred method and share the fee and batch details.</p></div>;
  return (
    <form className="lf" onSubmit={submit} aria-labelledby="lf-h">
      <h3 id="lf-h">Talk to a counsellor{courseTitle ? ` about ${courseTitle}` : ''}</h3>
      <p className="lf-sub">Fees, batch dates and timings are shared by a counsellor. No payment is needed to ask.</p>
      <label>What would you like?<select name="type" defaultValue="fee_request">{types.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
      <label>Your name<input name="name" required minLength={2} maxLength={100} autoComplete="name" /></label>
      <label>Mobile number<input name="phone" type="tel" required inputMode="numeric" autoComplete="tel" placeholder="10-digit number" maxLength={20} /></label>
      <label>Email <span>(optional)</span><input name="email" type="email" maxLength={200} autoComplete="email" /></label>
      <label>Best way to reach you<select name="pref" defaultValue="phone"><option value="phone">Phone call</option><option value="whatsapp">WhatsApp</option><option value="email">Email</option></select></label>
      <label>Anything we should know? <span>(optional)</span><textarea name="message" rows={3} maxLength={1000} /></label>
      <div className="lf-hp" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <label className="lf-consent"><input type="checkbox" name="consent" required /><span>I agree that ADIVAS may contact me about this request. See the <a href="/school/privacy">privacy notice</a>. Students under 18 should ask a parent or guardian to submit this form.</span></label>
      {error && <p className="lf-error" role="alert">{error}</p>}
      <button disabled={state === 'busy'}>{state === 'busy' ? 'Sending…' : 'Send my request'}</button>
    </form>
  );
}
