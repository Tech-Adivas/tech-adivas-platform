'use client';
import {useEffect, useState} from 'react';

/**
 * Reminders by SMS or WhatsApp. Shown only when the institute has switched messaging on (it is off by default), so learners never see a feature that does not work.
 * Nothing is sent until the learner ticks a channel and confirms the number; unticking always works.
 */
export function MessagingPrefs() {
  const [d, setD] = useState<any>(null), [sms, setSms] = useState(false), [wa, setWa] = useState(false), [confirm, setConfirm] = useState(false), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [busy, setBusy] = useState(false);
  const load = () => fetch('/api/messaging', {cache: 'no-store'}).then(r => r.ok ? r.json() : null).then(j => { if (j) { setD(j); setSms(!!j.prefs.sms); setWa(!!j.prefs.whatsapp); } }).catch(() => {});
  useEffect(() => { void load(); }, []);
  if (!d || (!d.enabled.sms && !d.enabled.whatsapp)) return null;      // switched off: nothing to show
  const already = d.prefs.sms || d.prefs.whatsapp, changedOn = (sms && !d.prefs.sms) || (wa && !d.prefs.whatsapp);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(null);
    try { const r = await fetch('/api/messaging', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({sms, whatsapp: wa, confirm})}); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Could not save.'); setMsg({t: 'ok', m: sms || wa ? 'Saved. You will get reminders on the channels you chose.' : 'Saved. You will not get SMS or WhatsApp reminders.'}); setConfirm(false); await load(); }
    catch (er) { setMsg({t: 'err', m: (er as Error).message}); } finally { setBusy(false); }
  }
  return (
    <section className="db-hero" aria-labelledby="msg-h">
      <h2 id="msg-h">Reminders on your phone</h2>
      <p>Get a short message before your class, when a quiz is about to close, and when work is due. You choose the channels and can turn them off at any time.</p>
      {!d.prefs.phoneValid ? <p className="dk-note">Add a valid 10-digit Indian mobile number in your details above to turn these on.</p> : <form onSubmit={save} style={{display: 'grid', gap: 8, maxWidth: 560}}>
        <p className="dk-note">Messages go to the number on your profile: <b>{d.prefs.phoneOnFile}</b>. If you change the number you will be asked again.</p>
        {d.enabled.sms && <label><input type="checkbox" checked={sms} onChange={e => setSms(e.target.checked)} /> SMS reminders</label>}
        {d.enabled.whatsapp && <label><input type="checkbox" checked={wa} onChange={e => setWa(e.target.checked)} /> WhatsApp reminders</label>}
        {changedOn && <label><input type="checkbox" checked={confirm} onChange={e => setConfirm(e.target.checked)} /> This is my number, and I agree to receive these reminders from ADIVAS. I can turn them off here at any time.</label>}
        {msg && <p className={'st-msg ' + msg.t} role={msg.t === 'err' ? 'alert' : 'status'}>{msg.m}</p>}
        <p><button type="submit" disabled={busy || (changedOn && !confirm)}>{busy ? 'Saving…' : 'Save'}</button>{already ? <small> Currently on: {[d.prefs.sms && 'SMS', d.prefs.whatsapp && 'WhatsApp'].filter(Boolean).join(' and ')}</small> : null}</p>
      </form>}
    </section>
  );
}
