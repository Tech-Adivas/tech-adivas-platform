'use client';
import {useRef, useState} from 'react';
import {Download, CircleCheck} from 'lucide-react';
import './styles/home-premium.css';

/** Asks for contact details before a programme brochure is shared; the request reaches the counsellors as an enquiry. */
export function BrochureRequest({programme, title, privacyHref = '/school/privacy', onDone, onClose}: {programme: string; title: string; privacyHref?: string; onDone?: () => void; onClose?: () => void}) {
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle'), [error, setError] = useState(''), [url, setUrl] = useState(''), [first, setFirst] = useState(''), [bad, setBad] = useState<Record<string, string>>({});
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError('');
    const f = new FormData(e.currentTarget), phone = String(f.get('phone') || '').replace(/[\s-]/g, ''), email = String(f.get('email') || '').trim(), local: Record<string, string> = {};
    if (String(f.get('name') || '').trim().length < 2) local.name = 'Enter your name.';
    if (!/^(\+?91)?[6-9]\d{9}$/.test(phone)) local.phone = 'Enter a valid 10-digit mobile number.';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) local.email = 'Enter a valid email address.';
    if (f.get('consent') !== 'on') local.consent = 'Please tick the box so we can contact you.';
    setBad(local);
    if (Object.keys(local).length) { setError(Object.values(local)[0]); (e.currentTarget.querySelector('[aria-invalid=true]') as HTMLElement | null)?.focus(); return; }
    setState('busy');
    try {
      const r = await fetch('/api/brochure', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({programme, name: f.get('name'), phone: f.get('phone'), email: f.get('email'), consent: f.get('consent') === 'on', contact_extra: f.get('contact_extra')})});
      const j = await r.json();
      if (!r.ok) { if (j.fields) setBad(j.fields); throw new Error(j.fields ? Object.values(j.fields as Record<string, string>)[0] : j.error || 'Please try again.'); }
      if (j.url) { setUrl(j.url); setFirst(String(f.get('name') || '').trim().split(/\s+/)[0].slice(0, 30)); setState('done'); onDone?.(); } else throw new Error('We could not prepare the download. Please try again, or call us on 79044 90016 and a counsellor will send the brochure.');
    } catch (x) { setError(x instanceof Error ? x.message : 'Please try again.'); setState('idle'); }
  }
  if (state === 'done') return <div className="ui-bf ui-bf--done" role="status">
    <span className="ui-bf__ok" aria-hidden="true"><CircleCheck size={30} /></span>
    <h3>Thank you{first ? ', ' + first : ''}.</h3>
    <p>Your brochure for <b>{title}</b> is ready. A counsellor will call you about batches, fees and entry level.</p>
    <a className="ui-btn" href={url}><Download size={18} aria-hidden="true" /> Download the brochure</a>
    {onClose && <button type="button" className="ui-bf__later" onClick={onClose}>Close</button>}
    <p className="ui-bf__small">The download link works for 30 minutes. Ask again if it expires.</p>
  </div>;
  return <form className="ui-bf" onSubmit={submit} noValidate>
    <label><span>Your name</span><input name="name" aria-invalid={bad.name ? true : undefined} autoComplete="name" required maxLength={80} /></label>
    <label><span>Mobile number</span><input name="phone" aria-invalid={bad.phone ? true : undefined} type="tel" inputMode="tel" autoComplete="tel" required maxLength={20} /></label>
    <label><span>Email</span><input name="email" required aria-invalid={bad.email ? true : undefined} type="email" autoComplete="email" maxLength={120} /></label>
    <div className="ui-bf__hp" aria-hidden="true" inert><input name="contact_extra" tabIndex={-1} autoComplete="off" defaultValue="" /></div>
    <label className="ui-bf__consent"><input name="consent" aria-invalid={bad.consent ? true : undefined} type="checkbox" required /><span>I agree to be contacted about this programme. See the <a href={privacyHref}>privacy notice</a>.</span></label>
    {error && <p className="ui-bf__err" role="alert">{error}</p>}
    <button className="ui-btn" type="submit" disabled={state === 'busy'}><Download size={18} aria-hidden="true" /> {state === 'busy' ? 'Please wait…' : 'Get the brochure'}</button>
  </form>;
}

/** The side-panel action: opens the contact form in a dialog, so there is one brochure option on the page. */
export function BrochureButton({programme, title, className = 'ui-btn'}: {programme: string; title: string; className?: string}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [done, setDone] = useState(false), [round, setRound] = useState(0);
  const close = () => { ref.current?.close(); if (done) { setDone(false); setRound(n => n + 1); } };
  return <>
    <button type="button" className={className} onClick={() => ref.current?.showModal()}><Download size={className === 'ui-btn' ? 18 : 16} aria-hidden="true" /> Download brochure</button>
    <dialog ref={ref} className="ui-dlg" aria-labelledby="bf-h" onClick={e => { if (e.target === ref.current) close(); }}>
      <div className="ui-dlg__in">
        <div className="ui-dlg__head"><h2 id="bf-h">{done ? 'Your brochure is ready' : 'Get the brochure'}</h2><button type="button" className="ui-dlg__x" aria-label="Close" onClick={close}>×</button></div>
        {!done && <p>Share your contact details to download the overview of {title}. A counsellor will follow up on batches, fees and entry level. The week-by-week plan is shared with enrolled learners.</p>}
        <BrochureRequest key={round} programme={programme} title={title} onDone={() => setDone(true)} onClose={close} />
      </div>
    </dialog>
  </>;
}
