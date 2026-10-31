'use client';
import {useRef, useState} from 'react';
import {Download} from 'lucide-react';

/** Asks for contact details before a programme brochure is shared; the request reaches the counsellors as an enquiry. */
export function BrochureRequest({programme, title, privacyHref = '/school/privacy'}: {programme: string; title: string; privacyHref?: string}) {
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle'), [error, setError] = useState(''), [url, setUrl] = useState('');
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(''); setState('busy');
    const f = new FormData(e.currentTarget);
    try {
      const r = await fetch('/api/brochure', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({programme, name: f.get('name'), phone: f.get('phone'), email: f.get('email'), consent: f.get('consent') === 'on', contact_extra: f.get('contact_extra')})});
      const j = await r.json();
      if (!r.ok) throw new Error(j.fields ? Object.values(j.fields as Record<string, string>)[0] : j.error || 'Please try again.');
      if (j.url) { setUrl(j.url); setState('done'); } else throw new Error('We could not prepare the download. Please try again, or call us on 79044 90016 and a counsellor will send the brochure.');
    } catch (x) { setError(x instanceof Error ? x.message : 'Please try again.'); setState('idle'); }
  }
  if (state === 'done') return <div className="ui-bf ui-bf--done" role="status"><p><b>Thank you.</b> A counsellor will also contact you about {title}.</p><a className="ui-btn" href={url}><Download size={18} aria-hidden="true" /> Download the brochure</a><p className="ui-bf__small">This link works for 30 minutes. Ask again if it expires.</p></div>;
  return <form className="ui-bf" onSubmit={submit} noValidate>
    <label><span>Your name</span><input name="name" autoComplete="name" required maxLength={80} /></label>
    <label><span>Mobile number</span><input name="phone" type="tel" inputMode="tel" autoComplete="tel" required maxLength={20} /></label>
    <label><span>Email <small>(optional)</small></span><input name="email" type="email" autoComplete="email" maxLength={120} /></label>
    <div className="ui-bf__hp" aria-hidden="true" inert><input name="contact_extra" tabIndex={-1} autoComplete="off" defaultValue="" /></div>
    <label className="ui-bf__consent"><input name="consent" type="checkbox" required /><span>I agree to be contacted about this programme. See the <a href={privacyHref}>privacy notice</a>.</span></label>
    {error && <p className="ui-bf__err" role="alert">{error}</p>}
    <button className="ui-btn" type="submit" disabled={state === 'busy'}><Download size={18} aria-hidden="true" /> {state === 'busy' ? 'Please wait…' : 'Get the brochure'}</button>
  </form>;
}

/** The side-panel action: opens the contact form in a dialog, so there is one brochure option on the page. */
export function BrochureButton({programme, title}: {programme: string; title: string}) {
  const ref = useRef<HTMLDialogElement>(null);
  return <>
    <button type="button" className="ui-btn" onClick={() => ref.current?.showModal()}><Download size={18} aria-hidden="true" /> Download brochure</button>
    <dialog ref={ref} className="ui-dlg" aria-labelledby="bf-h" onClick={e => { if (e.target === ref.current) ref.current?.close(); }}>
      <div className="ui-dlg__in">
        <div className="ui-dlg__head"><h2 id="bf-h">Get the brochure</h2><button type="button" className="ui-dlg__x" aria-label="Close" onClick={() => ref.current?.close()}>×</button></div>
        <p>Share your contact details to download the overview of {title}. A counsellor will follow up on batches, fees and entry level. The week-by-week plan is shared with enrolled learners.</p>
        <BrochureRequest programme={programme} title={title} />
      </div>
    </dialog>
  </>;
}
