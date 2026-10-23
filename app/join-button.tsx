'use client';
import {useState} from 'react';

/**
 * "Join class" for an online class. The meeting link is never in the page: it is fetched when the learner clicks, and only while joining is open
 * (15 minutes before the class until 30 minutes after it ends). `staff` is for a trainer opening the link to start the class.
 */
export function JoinButton({c, staff = false}: {c: {id: string; online?: boolean; has_link?: boolean; join_open?: boolean; join_opens_at?: number | null}; staff?: boolean}) {
  const [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  if (!c.online && !staff) return null;
  const at = (ms: number) => new Date(ms).toLocaleTimeString('en-IN', {timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit'});
  if (!staff && !c.has_link) return <small className="dk-note">Online class. Your trainer will add the meeting link before the class.</small>;
  if (!staff && !c.join_open) return <small className="dk-note">Online class. Joining opens at {at(Number(c.join_opens_at))}.</small>;
  async function go() {
    setBusy(true); setMsg('');
    try {
      const r = await fetch(staff ? '/api/ops' : '/api/learn', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'join-session', sessionId: c.id})});
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Could not open the class.');
      setMsg(`Opening ${j.host} in a new tab.`); window.open(j.url, '_blank', 'noopener,noreferrer');
    } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  }
  return <span><button type="button" disabled={busy} onClick={() => void go()}>{staff ? 'Open class link' : 'Join class'}</button>{msg ? <small role="status"> {msg}</small> : null}</span>;
}
