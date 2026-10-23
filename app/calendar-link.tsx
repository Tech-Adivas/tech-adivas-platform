'use client';
import {useEffect, useState} from 'react';

/** "Add my classes to my phone's calendar": creates a private link that Google Calendar, Apple Calendar or Outlook can subscribe to. Shown once; a new link replaces the old. */
export function CalendarLink() {
  const [exists, setExists] = useState<boolean | null>(null), [url, setUrl] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), [copied, setCopied] = useState(false);
  useEffect(() => { fetch('/api/calendar', {cache: 'no-store'}).then(r => r.json()).then(j => setExists(!!j.exists)).catch(() => setExists(false)); }, []);
  async function act(action: 'rotate' | 'revoke') {
    if (action === 'rotate' && exists && !confirm('Make a new link? The old link will stop working, so calendars using it need the new one.')) return;
    if (action === 'revoke' && !confirm('Turn off your calendar link? Calendars using it will stop updating.')) return;
    setBusy(true); setMsg(''); setCopied(false);
    try { const r = await fetch('/api/calendar', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action})}); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Something went wrong.'); setUrl(action === 'rotate' ? j.url : ''); setExists(action === 'rotate'); }
    catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  }
  if (exists === null) return null;
  return (
    <section className="ds-card" style={{marginTop: 24, padding: 20}} aria-labelledby="cal-h">
      <h2 id="cal-h" style={{marginTop: 0}}>Add my schedule to my calendar</h2>
      <p>Your classes, quiz closing times and work due dates, kept up to date in the calendar app on your phone or computer.</p>
      {url ? <>
        <p><b>Your private link</b> (shown once; anyone who has it can see your schedule, so do not share it):</p>
        <p><input readOnly value={url} onFocus={e => e.currentTarget.select()} aria-label="Private calendar link" style={{width: '100%'}} /></p>
        <p><button type="button" onClick={() => { void navigator.clipboard?.writeText(url).then(() => setCopied(true)); }}>{copied ? 'Copied' : 'Copy link'}</button></p>
        <ul><li><b>Google Calendar:</b> Other calendars (+) → From URL → paste the link.</li><li><b>iPhone / Mac:</b> Calendar → File → New Calendar Subscription → paste the link.</li><li><b>Outlook:</b> Add calendar → Subscribe from web → paste the link.</li></ul>
        <p className="dk-note">Calendars refresh on their own, usually every few hours.</p></>
        : <p className="dk-note">{exists ? 'A calendar link is active. For safety it cannot be shown again; make a new one if you need it.' : 'You do not have a calendar link yet.'}</p>}
      {msg && <p className="st-msg err" role="alert">{msg}</p>}
      <p><button type="button" disabled={busy} onClick={() => void act('rotate')}>{exists ? 'Make a new link' : 'Get my calendar link'}</button>{exists ? <> <button type="button" className="sec" disabled={busy} onClick={() => void act('revoke')}>Turn it off</button></> : null}</p>
    </section>
  );
}
