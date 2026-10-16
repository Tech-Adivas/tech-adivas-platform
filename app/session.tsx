'use client';
import {useEffect, useState} from 'react';
import {homeFor} from '@/lib/nav';

/** Who is signed in, asked once per page load and shared by every header and call to action on the page. */
type Who = {name: string; role: string} | null;
let cached: Promise<Who> | null = null;
const ask = (): Promise<Who> => (cached ??= fetch('/api/portal', {cache: 'no-store'}).then(r => r.json()).then(j => (j?.student ? {name: j.student.name, role: j.student.role} : null)).catch(() => null));
export const forgetSession = () => { cached = null; };

export function useSession(): {status: 'loading' | 'in' | 'out'; who: Who} {
  const [state, setState] = useState<{status: 'loading' | 'in' | 'out'; who: Who}>({status: 'loading', who: null});
  useEffect(() => { let live = true; void ask().then(who => { if (live) setState(who ? {status: 'in', who} : {status: 'out', who: null}); }); return () => { live = false; }; }, []);
  return state;
}

/** The public site's sign-in entry. Signed out: "Sign in". Signed in: the person's workspace and a way to sign out, so "Login" is never offered to someone who already is. */
export function SessionNav({onNavigate}: {onNavigate?: () => void}) {
  const {status, who} = useSession();
  const out = async () => { try { await fetch('/api/portal', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'logout'})}); } finally { forgetSession(); location.href = '/school'; } };
  if (status === 'in' && who) return <><a href={homeFor(who.role)} className="session-link" onClick={onNavigate}>My workspace</a><button type="button" className="session-out" onClick={() => void out()}>Sign out</button></>;
  return <a href="/learn" className="session-link" onClick={onNavigate}>{status === 'out' ? 'Sign in' : 'Portal'}</a>;
}
