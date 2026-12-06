'use client';
import {useState} from 'react';

type Counts = {leads: number; enquiries: number; emails: number};

/** Erasure for people who never had an account (enquiry, brochure or callback requests). Shows counts only, then asks for confirmation. */
export function EnquiryErasure() {
  const [email, setEmail] = useState(''), [phone, setPhone] = useState('');
  const [counts, setCounts] = useState<Counts | null>(null);
  const [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null);
  const [busy, setBusy] = useState(false);
  async function post(body: object) {
    const r = await fetch('/api/profile', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}), j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'The request failed. Please try again.');
    return j;
  }
  async function look(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(null); setCounts(null);
    try { setCounts(await post({action: 'enquiry-erasure-preview', email, phone})); } catch (err) { setMsg({t: 'err', m: (err as Error).message}); } finally { setBusy(false); }
  }
  async function erase() {
    if (!counts || !confirm(`Erase ${counts.enquiries} enquiry record(s), ${counts.leads} lead(s) and ${counts.emails} e-mail(s) for this person? This cannot be undone.`)) return;
    setBusy(true); setMsg(null);
    try { const j = await post({action: 'enquiry-erasure', email, phone, confirm: true}); setMsg({t: 'ok', m: `Erased: ${j.enquiries} enquiry record(s), ${j.leads} lead(s) anonymised, ${j.emails} e-mail(s) deleted.`}); setCounts(null); setEmail(''); setPhone(''); }
    catch (err) { setMsg({t: 'err', m: (err as Error).message}); } finally { setBusy(false); }
  }
  return (
    <section aria-labelledby="h-enq-erase" style={{marginTop: 28}}>
      <h2 id="h-enq-erase">Erase an enquiry (no account)</h2>
      <p>For someone who only sent an enquiry, a brochure request or a callback request. Enter the e-mail address or mobile number they used. You see only how many records match; their details are never shown here. Leads stay as anonymous rows so counts and history remain.</p>
      <form onSubmit={look} noValidate>
        <label>E-mail address<input type="email" value={email} onChange={e => { setEmail(e.target.value); setCounts(null); }} autoComplete="off" /></label>
        <label>Mobile number<input type="tel" inputMode="numeric" value={phone} onChange={e => { setPhone(e.target.value); setCounts(null); }} autoComplete="off" /></label>
        <button disabled={busy || (!email && !phone)}>Check records</button>
      </form>
      {msg && <p role={msg.t === 'err' ? 'alert' : 'status'} className={'st-msg ' + msg.t}>{msg.m}</p>}
      {counts && <div role="status"><p><b>{counts.enquiries}</b> enquiry record(s), <b>{counts.leads}</b> lead(s) and <b>{counts.emails}</b> stored e-mail(s) match.</p>
        {counts.enquiries + counts.leads + counts.emails > 0 ? <button className="sec" disabled={busy} onClick={() => void erase()}>Erase these records</button> : <p>Nothing to erase.</p>}</div>}
    </section>
  );
}
