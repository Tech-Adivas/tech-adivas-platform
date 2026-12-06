'use client';
import {track} from './track';
import {useRef, useState} from 'react';
import * as V from '@tech-adivas-tass/platform-kit/lib/validate';
import {FieldError, aria, serverFields} from '@tech-adivas-tass/platform-kit/ui/fields';

async function verifyApi(body: unknown) {
  const r = await fetch('/api/verify', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || 'Please try again.');
  return j;
}

const types = [
  {id: 'fee_request', label: 'Request course fee details'},
  {id: 'demo', label: 'Request a free demo class'},
  {id: 'counselling', label: 'Request course counselling'},
  {id: 'callback', label: 'Request a callback'},
  {id: 'visit', label: 'Request a centre visit in Madurai'},
  {id: 'enquiry', label: 'Ask a question'},
];

/** Per-site wording of the visit option. */
const visitLabel = {school: 'Request a visit to the institute in Madurai', tcps: 'Request a centre visit in Madurai'} as const;
/** The sub-text under the heading: when the page already shows the fee, the form must not say that fees are shared by a counsellor. */
export const leadSubtext = (feeShown: boolean) => (feeShown ? 'Batch dates and timings' : 'Fees, batch dates and timings') + ' are shared by a counsellor. No payment is needed to ask.';

/**
 * Public enquiry form. Fees are never shown here: a counsellor shares them. Consent is required and recorded.
 * With `verify` (used after the Skill Challenge and Career Guidance) the person also gives their school, college or organisation and place,
 * and must prove their e-mail with an emailed code before sending. Their phone is not verified yet (no SMS provider), and the form says so.
 */
export function LeadForm({courseId, courseTitle, entry = 'course-page', context = '', requestType, heading, verify = false, compact = false, twoWay = false, courses, privacyHref, org, site, feeShown = false}: {twoWay?: boolean; privacyHref: string; org: string; site: 'school' | 'tcps'; feeShown?: boolean; courseId?: string; courseTitle?: string; entry?: string; context?: string; requestType?: string; heading?: string; verify?: boolean; compact?: boolean; courses?: {id: string; title: string}[]}) {
  const started = useRef(false);   // one 'enquiry started' count per form, on first focus; the event carries only the entry point
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const [error, setError] = useState(''), [errs, setErrs] = useState<Record<string, string>>({});
  const clear = (n: string) => setErrs(e => (e[n] ? Object.fromEntries(Object.entries(e).filter(([k]) => k !== n)) : e));
  const [email, setEmail] = useState(''), [codeSent, setCodeSent] = useState(false), [code, setCode] = useState(''), [token, setToken] = useState(''), [vBusy, setVBusy] = useState(false), [vMsg, setVMsg] = useState('');
  const emailLooksOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const changeEmail = (v: string) => { clear('email'); setEmail(v); setToken(''); setCodeSent(false); setCode(''); setVMsg(''); };   // a different address needs its own proof
  async function sendCode() { setVBusy(true); setVMsg(''); setError(''); try { await verifyApi({action: 'send-email', email: email.trim()}); setCodeSent(true); setVMsg('We emailed a 6-digit code to ' + email.trim() + '. It works for 10 minutes.'); } catch (err) { setError(err instanceof Error ? err.message : 'Please try again.'); } finally { setVBusy(false); } }
  async function checkCode() { setVBusy(true); setError(''); try { const j = await verifyApi({action: 'check-email', email: email.trim(), code}); setToken(j.token); setVMsg(''); } catch (err) { setError(err instanceof Error ? err.message : 'Please try again.'); } finally { setVBusy(false); } }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null);   // the button pressed is included, so with `twoWay` it names the request type
    const c = V.check({
      name: V.name(f.get('name'), 'Your name'), phone: V.mobile(f.get('phone')), email: V.email(verify ? email : f.get('email') ?? '', {required: verify || !twoWay}),
      ...(verify ? {organisation: V.placeName(f.get('organisation'), 'School, college or organisation', 150), place: V.placeName(f.get('place'), 'Place')} : {}),
    });
    const found: Record<string, string> = c.ok ? {} : {...c.errors};
    if (verify && !token && !found.email) found.email = 'Verify your email with the code we send you.';
    if (f.get('consent') !== 'on') found.consent = 'Please agree so we can contact you about this request.';
    if (Object.keys(found).length) { setErrs(found); setError(''); return; }
    setErrs({}); setState('busy'); setError('');
    const p = new URLSearchParams(location.search);
    let ref = ''; try { ref = document.referrer ? new URL(document.referrer).hostname : ''; } catch { ref = ''; }
    const source = [entry, [p.get('utm_source'), p.get('utm_medium'), p.get('utm_campaign')].filter(Boolean).join('/'), ref && ref !== location.hostname ? 'from ' + ref : ''].filter(Boolean).join(' | ');   // where the request came from, so a counsellor knows the context
    try {
      const r = await fetch('/api/leads', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({
        action: 'create', courseId: courseId || (f.get('course') as string) || undefined, requestType: requestType || f.get('type'), name: f.get('name'), phone: f.get('phone'), email: verify ? email.trim() : f.get('email') ?? '', organisation: f.get('organisation'), place: f.get('place'), emailToken: verify ? token : undefined, contactPref: f.get('pref'), callbackWindow: f.get('when') || undefined, landing: location.pathname,
        message: [context, (() => { try { const t = courseId && sessionStorage.getItem('trial:' + courseId); return t ? `Skill trial on the course page: ${t} correct` : ''; } catch { return ''; } })(), f.get('message')].filter(Boolean).join('\n').slice(0, 1000), consent: f.get('consent') === 'on', website: f.get('website'), source})});
      const j = await r.json();
      if (!r.ok) { const fe = serverFields(j); if (Object.keys(fe).length) setErrs(fe); throw new Error(Object.keys(fe).length ? '' : j.error || 'Please try again.'); }
      setState('done');
    } catch (err) { setError(err instanceof Error ? err.message : 'Please try again.'); setState('idle'); }
  }
  if (state === 'done') return <div className={compact ? 'lf lf-compact lf-done' : 'lf lf-done'} role="status"><h3>Thank you. We have your request.</h3><p>A counsellor will contact you{courseTitle ? ` about ${courseTitle}` : ''} using your preferred method and share the fee and batch details.</p></div>;
  return (
    <form className={compact ? 'lf lf-compact' : 'lf'} onSubmit={submit} onInput={e => clear((e.target as HTMLInputElement).name)} onFocus={() => { if (started.current) return; started.current = true; track('enquiry_start', entry.replace(/[^a-z0-9:-]/g, '').slice(0, 60) || 'form'); }} noValidate aria-labelledby="lf-h">
      <h3 id="lf-h">{heading || `Talk to a counsellor${courseTitle ? ` about ${courseTitle}` : ''}`}</h3>
      <p className="lf-sub">{leadSubtext(feeShown)}</p>
      {!requestType && !twoWay && <label>What would you like?<select name="type" defaultValue="fee_request">{types.map(t => <option key={t.id} value={t.id}>{t.id === 'visit' ? visitLabel[site] : t.label}</option>)}</select></label>}
      {!courseId && courses && courses.length > 0 && <label>Which course are you interested in? (optional)<select name="course" defaultValue=""><option value="">Not sure yet</option>{courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label>}
      <label>Your name<input name="name" required maxLength={100} autoComplete="name" {...aria('lf-e-name', errs.name)} /><FieldError id="lf-e-name" error={errs.name} /></label>
      <label>Mobile number<input name="phone" type="tel" required inputMode="numeric" autoComplete="tel" placeholder="10-digit number" maxLength={20} {...aria('lf-e-phone', errs.phone)} /><FieldError id="lf-e-phone" error={errs.phone} /></label>
      {verify ? <>
        <label>Email<input name="email" type="email" required maxLength={254} autoComplete="email" value={email} onChange={e => changeEmail(e.target.value)} readOnly={!!token} {...aria('lf-e-email', errs.email)} /><FieldError id="lf-e-email" error={errs.email} /></label>
        {token ? <p className="lf-ok" role="status">✓ Email verified. <button type="button" className="lf-link" onClick={() => changeEmail(email)}>Use a different email</button></p> : <div className="lf-verify">
          {!codeSent ? <button type="button" disabled={!emailLooksOk || vBusy} onClick={() => void sendCode()}>{vBusy ? 'Sending…' : 'Send verification code'}</button> : <>
            <label>6-digit code from your email<input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} placeholder="000000" /></label>
            <button type="button" disabled={code.length !== 6 || vBusy} onClick={() => void checkCode()}>{vBusy ? 'Checking…' : 'Verify email'}</button>
            <button type="button" className="lf-link" disabled={vBusy} onClick={() => void sendCode()}>Send the code again</button></>}
          {vMsg && <p className="lf-sub" role="status">{vMsg}</p>}</div>}
        <label>School, college or organisation<input name="organisation" required maxLength={150} autoComplete="organization" {...aria('lf-e-organisation', errs.organisation)} /><FieldError id="lf-e-organisation" error={errs.organisation} /></label>
        <label>Place (town or city)<input name="place" required maxLength={100} autoComplete="address-level2" {...aria('lf-e-place', errs.place)} /><FieldError id="lf-e-place" error={errs.place} /></label>
      </> : twoWay ? null : <label>Email<input name="email" type="email" required maxLength={254} autoComplete="email" {...aria('lf-e-email', errs.email)} /><FieldError id="lf-e-email" error={errs.email} /></label>}
      {verify && <p className="lf-sub">Your mobile number is checked for format only. A counsellor will confirm it when they call you.</p>}
      {twoWay ? <input type="hidden" name="pref" value="phone" /> : <>
      <label>Best way to reach you<select name="pref" defaultValue="phone"><option value="phone">Phone call</option><option value="whatsapp">WhatsApp</option><option value="email">Email</option></select></label>
      <label>Best time to call (optional)<select name="when" defaultValue=""><option value="">Any time</option><option value="morning">Morning</option><option value="afternoon">Afternoon</option><option value="evening">Evening</option></select></label>
      <label>Anything we should know? (optional)<textarea name="message" rows={3} maxLength={1000} /></label>
      </>}
      <div className="lf-hp" aria-hidden="true" inert><input name="website" tabIndex={-1} autoComplete="off" defaultValue="" /></div>
      <label className="lf-consent"><input type="checkbox" name="consent" required {...aria('lf-e-consent', errs.consent)} /><span>I agree that {org} may contact me about this request. See the <a href={privacyHref}>privacy notice</a>. Students under 18 should ask a parent or guardian to submit this form.</span></label>
      <FieldError id="lf-e-consent" error={errs.consent} />
      {error && <p className="lf-error" role="alert">{error}</p>}
      {twoWay ? <div className="lf-two"><button className="lf-btn lf-btn-primary" name="type" value="callback" disabled={state === 'busy'}>{state === 'busy' ? 'Sending…' : 'Call me back'}</button><button className="lf-btn lf-btn-secondary" name="type" value="fee_request" disabled={state === 'busy'}>Ask about fee and next batch</button></div> : <button className="lf-btn lf-btn-primary" disabled={state === 'busy'}>{state === 'busy' ? 'Sending…' : 'Send my request'}</button>}
    </form>
  );
}
