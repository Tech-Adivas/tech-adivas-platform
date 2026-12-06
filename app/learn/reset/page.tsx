'use client';
import {PasswordInput} from '@tech-adivas-tass/platform-kit/ui/password-input';
import {useEffect, useState} from 'react';
import {AuthShell} from '../../auth-shell';

async function api(body: unknown) {
  const r = await fetch('/api/auth', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || 'Please try again.');
  return j;
}

export default function ResetPage() {
  const [token, setToken] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [invite, setInvite] = useState(false);
  useEffect(() => { const q = new URLSearchParams(location.search); setToken(q.get('token') || ''); setInvite(q.get('invite') === '1'); }, []);
  const run = async (fn: () => Promise<void>) => { setBusy(true); setError(''); try { await fn(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } };

  return (
    <AuthShell>
      <h1>{token ? (invite ? 'Welcome to ADIVAS' : 'Choose a new password') : 'Reset your password'}</h1>
      {done ? <><p className="au-lead" role="status">{token ? (invite ? 'Your account is active and your password is set. ' : 'Your password has been changed and you have been signed out everywhere. ') : ''}{msg}</p><a className="au-btn" href="/learn">Go to sign in</a></> : token ? (
        <>
        <p className="au-lead">{invite ? 'Choose your own password to activate your account. Nobody else will ever see it.' : 'Choose a new password for your account.'} Use at least 8 characters and avoid common passwords.</p>
        <form onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); if (f.get('password') !== f.get('confirm')) { setError('The two passwords must match.'); return; } void run(async () => { await api({action: 'password-reset-complete', token, password: f.get('password')}); setDone(true); }); }}>
          <label>New password<PasswordInput name="password" autoComplete="new-password" minLength={8} maxLength={128} required /></label>
          <label>Confirm new password<PasswordInput name="confirm" autoComplete="new-password" minLength={8} maxLength={128} required /></label>
          {error && <p className="au-err" role="alert">{error}</p>}
          <button className="au-btn" disabled={busy}>{busy ? 'Saving…' : invite ? 'Activate my account' : 'Change password'}</button>
        </form></>
      ) : (
        <>
        <p className="au-lead">Enter the email address of your ADIVAS account. If it matches, we will email you a link that works for 30 minutes.</p>
        <form onSubmit={e => { e.preventDefault(); const email = new FormData(e.currentTarget).get('email'); void run(async () => { const j = await api({action: 'password-reset-request', email}); setMsg(j.message); setDone(true); }); }}>
          <label>Email<input name="email" type="email" autoComplete="username" maxLength={200} required autoFocus /></label>
          {error && <p className="au-err" role="alert">{error}</p>}
          <button className="au-btn" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
        </form>
        <p className="au-note"><a href="/learn">Back to login</a></p></>
      )}
    </AuthShell>);
}
