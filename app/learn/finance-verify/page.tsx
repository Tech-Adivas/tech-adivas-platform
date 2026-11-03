'use client';
import {useEffect, useState} from 'react';
import {MfaStep} from '../mfa-step';

/** Company cash flow asks for an authenticator code even when the school sign-in did not. Returns to the finance hand-off once verified. */
export default function Page() {
  const [mode, setMode] = useState<'required' | 'setup' | null>(null), [state, setState] = useState(''), [error, setError] = useState('');
  useEffect(() => {
    const s = new URLSearchParams(window.location.search).get('state') || '';
    if (!/^[a-f0-9]{64}$/.test(s)) { setError('Restart sign-in from the finance website.'); return; }
    setState(s);
    fetch('/api/auth', {cache: 'no-store'}).then(r => r.json()).then(j => {
      if (!j.signedIn) { window.location.replace('/learn?next=' + encodeURIComponent('/finance')); return; }
      setMode(j.mfa?.enabled ? 'required' : 'setup');
    }).catch(() => setError('Please try again.'));
  }, []);
  if (error) return <main id="main" className="portal-loading"><p role="alert">{error}</p></main>;
  if (!mode) return <p role="status" className="portal-loading">Checking your sign-in…</p>;
  return <MfaStep mode={mode} onDone={() => window.location.replace('/api/finance-login?op=authorize&state=' + state)} />;
}
