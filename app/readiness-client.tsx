'use client';
import {useRef, useState} from 'react';
import {ArrowRight, Check, Lock} from 'lucide-react';
import * as V from '@tech-adivas-tass/platform-kit/lib/validate';
import {FieldError, aria, serverFields} from '@tech-adivas-tass/platform-kit/ui/fields';
import {bands, dims, questions, roles, score, signalFor, summaryFor, timelines, type Answers} from '@/lib/readiness';

export function ReadinessClient() {
  const [ans, setAns] = useState<Answers>({}), [step, setStep] = useState(0), [done, setDone] = useState(false), [warn, setWarn] = useState(false);
  const [form, setForm] = useState<'idle' | 'busy' | 'sent'>('idle'), [err, setErr] = useState(''), [errs, setErrs] = useState<Record<string, string>>({});
  const clear = (n: string) => setErrs(e => (e[n] ? Object.fromEntries(Object.entries(e).filter(([k]) => k !== n)) : e));
  const top = useRef<HTMLDivElement>(null);
  const per = 3, pages = dims.length, r = score(ans);
  const pageQs = questions.slice(step * per, step * per + per), pageDone = pageQs.every(q => ans[q.id] !== undefined);
  const go = (n: number) => { setStep(n); setWarn(false); top.current?.scrollIntoView({behavior: 'smooth', block: 'start'}); };

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr('');
    const f = new FormData(e.currentTarget), company = String(f.get('company') || '').trim(), role = String(f.get('role') || ''), timeline = String(f.get('timeline') || '');
    const c = V.check({name: V.name(f.get('name'), 'Your name'), email: V.email(f.get('email')), phone: V.phone(f.get('phone')), company: V.placeName(f.get('company'), 'Company', 100),
      role: V.oneOf(role, roles, 'Role'), timeline: V.oneOf(timeline, timelines, 'Timeline')});
    const found: Record<string, string> = c.ok ? {} : {...c.errors}; if (f.get('agree') !== 'on') found.agree = 'Please agree so we can contact you.';
    if (Object.keys(found).length) { setErrs(found); return; }
    setErrs({}); setForm('busy');
    try {
      const res = await fetch('/api/portal', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'enquiry', education: false, name: f.get('name'), email: f.get('email'), phone: f.get('phone'), interest: 'Readiness assessment', signal: signalFor(r, timeline), message: summaryFor(r, {company, role, timeline}) + (f.get('note') ? '\nNote: ' + String(f.get('note')).slice(0, 300) : ''), website: f.get('website')})});
      const j = await res.json(); if (!res.ok) { const fe = serverFields(j); if (Object.keys(fe).length) setErrs(fe); throw new Error(Object.keys(fe).length ? '' : j.error || 'Please try again.'); } setForm('sent');
    } catch (x) { setErr((x as Error).message || 'Please try again.'); setForm('idle'); }
  }

  if (done) return (
    <div className="rd-card" ref={top}>
      <p className="cp-eyebrow">Your readiness view</p>
      <h2 className="cp-h2">Overall: <em>{r.band}</em> <small className="rd-score">{r.total} of {r.max}</small></h2>
      <p className="cp-lead">This is an indicative view based only on your answers. It is not an audit or a comparison with other organisations.</p>
      <ul className="rd-dims">{r.per.map(p => (
        <li key={p.dim.id}><div className="rd-dim-top"><strong>{p.dim.title}</strong><span className={'rd-band b' + bands.indexOf(p.band)}>{p.band}</span></div>
          <div className="rd-bar" role="img" aria-label={`${p.dim.title}: ${p.band}, ${p.score} of ${p.max}`}><span style={{width: (p.score / p.max) * 100 + '%'}} /></div><small>{p.dim.blurb}</small></li>))}</ul>
      <h3 className="rd-h3">Suggested next steps</h3>
      <ol className="rd-next">{r.focus.map(f => <li key={f.dim.id}><strong>{f.dim.title}</strong><p>{f.dim.next}</p><a className="cp-link" href={f.dim.practice.href}>Our practice: {f.dim.practice.title} <ArrowRight size={15} aria-hidden="true" /></a></li>)}</ol>

      <div className="rd-follow">
        {form === 'sent' ? <div role="status"><h3 className="rd-h3"><Check size={20} aria-hidden="true" /> Thank you. We have your summary.</h3><p>A senior member of our team will contact you with a considered view. A copy of your summary has been emailed to you.</p></div> : (
          <form onSubmit={send} onInput={e => clear((e.target as HTMLInputElement).name)} noValidate>
            <h3 className="rd-h3">Would you like us to review this with you?</h3>
            <p className="rd-sub">Optional. If you share your details, a senior member of our team will respond, usually within one working day. Your answers are only sent when you submit this form.</p>
            <div className="rd-grid">
              <label>Your name<input name="name" required maxLength={100} autoComplete="name" {...aria('rd-e-name', errs.name)} /><FieldError id="rd-e-name" error={errs.name} /></label>
              <label>Work email<input name="email" type="email" required maxLength={254} autoComplete="email" {...aria('rd-e-email', errs.email)} /><FieldError id="rd-e-email" error={errs.email} /></label>
              <label>Phone<input name="phone" type="tel" required maxLength={25} autoComplete="tel" placeholder="With country code if outside India" {...aria('rd-e-phone', errs.phone)} /><FieldError id="rd-e-phone" error={errs.phone} /></label>
              <label>Company<input name="company" required maxLength={100} autoComplete="organization" {...aria('rd-e-company', errs.company)} /><FieldError id="rd-e-company" error={errs.company} /></label>
              <label>Your role<select name="role" required defaultValue="" {...aria('rd-e-role', errs.role)}>{<option value="" disabled>Select</option>}{roles.map(x => <option key={x}>{x}</option>)}</select><FieldError id="rd-e-role" error={errs.role} /></label>
              <label>When are you planning to act?<select name="timeline" required defaultValue="" {...aria('rd-e-timeline', errs.timeline)}>{<option value="" disabled>Select</option>}{timelines.map(x => <option key={x}>{x}</option>)}</select><FieldError id="rd-e-timeline" error={errs.timeline} /></label>
            </div>
            <label>Anything we should know? <span>(optional)</span><textarea name="note" rows={3} maxLength={300} /></label>
            <div className="honeypot" aria-hidden="true" inert><input name="website" tabIndex={-1} autoComplete="off" defaultValue="" /></div>
            <label className="rd-consent"><input type="checkbox" name="agree" required {...aria('rd-e-agree', errs.agree)} /> I agree that Tech Adivas may contact me about this assessment.</label><FieldError id="rd-e-agree" error={errs.agree} />
            {err && <p className="rd-err" role="alert">{err}</p>}
            <button className="cp-btn" disabled={form === 'busy'}>{form === 'busy' ? 'Sending…' : 'Send my summary to Tech Adivas'} <ArrowRight size={18} aria-hidden="true" /></button>
          </form>)}
      </div>
      <p><button className="rd-link" onClick={() => { setAns({}); setStep(0); setDone(false); setForm('idle'); }}>Start again</button></p>
    </div>);

  return (
    <div className="rd-card" ref={top}>
      <div className="rd-prog" role="progressbar" aria-valuemin={0} aria-valuemax={pages} aria-valuenow={step + 1} aria-label={`Section ${step + 1} of ${pages}`}><span style={{width: ((step + 1) / pages) * 100 + '%'}} /></div>
      <p className="cp-eyebrow">Section {step + 1} of {pages}</p>
      <h2 className="cp-h2">{dims[step].title}</h2>
      <p className="rd-sub">{dims[step].blurb}</p>
      <ol className="rd-qs">{pageQs.map(q => (
        <li key={q.id} className={warn && ans[q.id] === undefined ? 'miss' : ''}><fieldset><legend>{q.text}</legend>
          <div className="rd-opts">{q.options.map((o, i) => <label key={o} className={ans[q.id] === i ? 'on' : ''}><input type="radio" name={q.id} checked={ans[q.id] === i} onChange={() => setAns({...ans, [q.id]: i})} /><span>{o}</span></label>)}</div></fieldset></li>))}</ol>
      {warn && !pageDone && <p className="rd-err" role="alert">Please answer all three questions to continue.</p>}
      <div className="rd-actions">
        {step > 0 && <button className="cp-btn light" onClick={() => go(step - 1)}>Back</button>}
        {step < pages - 1 ? <button className="cp-btn" onClick={() => pageDone ? go(step + 1) : setWarn(true)}>Continue <ArrowRight size={18} aria-hidden="true" /></button>
          : <button className="cp-btn" onClick={() => pageDone ? (setDone(true), top.current?.scrollIntoView({behavior: 'smooth', block: 'start'})) : setWarn(true)}>See my readiness view <ArrowRight size={18} aria-hidden="true" /></button>}
      </div>
      <p className="rd-meta"><Lock size={14} aria-hidden="true" /> Answers stay in your browser until you choose to send them.</p>
    </div>);
}
