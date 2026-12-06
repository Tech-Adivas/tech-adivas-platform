'use client';
import {useEffect, useRef, useState} from 'react';
import {ArrowRight, Check, Copy, Download, ShieldCheck, Smartphone} from 'lucide-react';
import {AuthShell} from '../auth-shell';
import {QrCode} from '../qr-code';

async function api(body: unknown) {
  const r = await fetch('/api/auth', {method: 'POST', headers: {'Content-Type': 'application/json', 'x-show-reason': '1'}, body: JSON.stringify(body)});   // keep the server's explanation of a wrong code (used, clock off, wrong entry)
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || 'Please try again.');
  return j;
}
const groups = (s: string) => s.replace(/(.{4})/g, '$1 ').trim();

/** Second sign-in step. mode "required": enter a code. mode "setup": a privileged account enrols an authenticator app by scanning a QR code. */
export function MfaStep({mode, onDone}: {mode: 'required' | 'setup'; onDone: () => void}) {
  const [setup, setSetup] = useState<{secret: string; uri: string} | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null), [saved, setSaved] = useState(false), [copied, setCopied] = useState('');
  const [error, setError] = useState(''), [busy, setBusy] = useState(false), started = useRef(false);
  const run = async (fn: () => Promise<void>) => { setBusy(true); setError(''); try { await fn(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } };
  // Setup starts by itself: the person only has to scan. (Starting again replaces the unconfirmed key, so a refresh is safe.)
  useEffect(() => { if (mode === 'setup' && !started.current) { started.current = true; void run(async () => setSetup(await api({action: 'mfa-setup-start'}))); } }, [mode]);
  const copy = async (text: string, what: string) => { try { await navigator.clipboard.writeText(text); setCopied(what); setTimeout(() => setCopied(''), 2000); } catch { /* the text is visible to copy by hand */ } };
  const download = () => { const url = URL.createObjectURL(new Blob([`ADIVAS recovery codes\nEach code works once. Keep this file somewhere safe.\n\n${codes!.join('\n')}\n`], {type: 'text/plain'})); const a = document.createElement('a'); a.href = url; a.download = 'adivas-recovery-codes.txt'; a.click(); URL.revokeObjectURL(url); };

  if (codes) return (
    <AuthShell wide>
      <h1>Save your recovery codes</h1>
      <p className="au-lead">If you lose your phone, each of these codes lets you sign in once. They are shown only now, so store them in a password manager or print them.</p>
      <ul className="au-codes">{codes.map(c => <li key={c}>{c}</li>)}</ul>
      <div className="au-tools"><button type="button" className="au-btn alt" onClick={() => void copy(codes.join('\n'), 'codes')}>{copied === 'codes' ? <><Check size={16} aria-hidden="true" /> Copied</> : <><Copy size={16} aria-hidden="true" /> Copy</>}</button><button type="button" className="au-btn alt" onClick={download}><Download size={16} aria-hidden="true" /> Download</button></div>
      <label className="au-check"><input type="checkbox" checked={saved} onChange={e => setSaved(e.target.checked)} /> I have saved these codes somewhere safe.</label>
      <button className="au-btn" disabled={!saved} onClick={onDone}>Continue to my workspace <ArrowRight size={18} aria-hidden="true" /></button>
    </AuthShell>);

  if (mode === 'setup') return (
    <AuthShell wide>
      <h1>Set up two-step sign-in</h1>
      <p className="au-lead">Staff accounts are protected with a code from an authenticator app. It takes about a minute.</p>
      <ol className="au-steps">
        <li><div><h2>Install an authenticator app</h2><p>Google Authenticator, Microsoft Authenticator or Authy on your phone. If you already have one, skip this step.</p></div></li>
        <li><div><h2>Scan this QR code</h2><p>In the app, choose <em>Add account</em> and then <em>Scan a QR code</em>.</p>
          {setup ? <><QrCode value={setup.uri} label="QR code for your authenticator app" />
            <details className="au-key"><summary>Can't scan? Enter the key by hand</summary><code>{groups(setup.secret)}</code>
              <div className="au-tools"><button type="button" className="au-btn alt" onClick={() => void copy(setup.secret, 'key')}>{copied === 'key' ? <><Check size={16} aria-hidden="true" /> Copied</> : <><Copy size={16} aria-hidden="true" /> Copy key</>}</button><a className="au-btn alt" href={setup.uri}><Smartphone size={16} aria-hidden="true" /> Open on this phone</a></div></details></>
            : <p role="status">{error ? '' : 'Preparing your QR code…'}</p>}</div></li>
        <li><div><h2>Enter the 6-digit code</h2><p>Type the code the app now shows for ADIVAS.</p></div></li>
      </ol>
      <form onSubmit={e => { e.preventDefault(); const code = new FormData(e.currentTarget).get('code'); void run(async () => setCodes((await api({action: 'mfa-setup-confirm', code})).recoveryCodes)); }}>
        <label className="au-code">6-digit code<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} placeholder="000000" required disabled={!setup} /></label>
        {error && <p className="au-err" role="alert">{error}</p>}
        <button className="au-btn" disabled={busy || !setup}>{busy ? 'Checking…' : 'Confirm and continue'} <ShieldCheck size={18} aria-hidden="true" /></button>
      </form>
    </AuthShell>);

  return (
    <AuthShell>
      <h1>Enter your code</h1>
      <p className="au-lead">Open your authenticator app and enter the 6-digit code shown for ADIVAS. Lost your phone? Use one of your recovery codes instead.</p>
      <form onSubmit={e => { e.preventDefault(); const code = new FormData(e.currentTarget).get('code'); void run(async () => { await api({action: 'mfa-verify', code}); onDone(); }); }}>
        <label className="au-code">Code<input name="code" autoComplete="one-time-code" maxLength={20} required autoFocus placeholder="000000" /></label>
        {error && <p className="au-err" role="alert">{error}</p>}
        <button className="au-btn" disabled={busy}>{busy ? 'Verifying…' : 'Verify and sign in'} <ArrowRight size={18} aria-hidden="true" /></button>
      </form>
      <p className="au-note">Lost both your phone and your recovery codes? Ask an administrator to reset your authenticator.</p>
    </AuthShell>);
}
