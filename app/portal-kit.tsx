'use client';
import {useEffect, useState} from 'react';

/** `reason: true` asks the error shield to keep the server's own wording for a rejected save (a clash, a closed batch), for staff screens where the exact reason is what the person needs. */
export async function api(url: string, body?: unknown, opts: {reason?: boolean} = {}) {
  const r = await fetch(url, body ? {method: 'POST', headers: {'Content-Type': 'application/json', ...(opts.reason ? {'x-show-reason': '1'} : {})}, body: JSON.stringify(body)} : {cache: 'no-store'});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'Please try again.'), {status: r.status});
  return j;
}

const IST = 'Asia/Kolkata';
export const fmtDateTime = (ms: number) => new Date(ms).toLocaleString('en-IN', {timeZone: IST, weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit'});
export const fmtDate = (ms: number) => new Date(ms).toLocaleDateString('en-IN', {timeZone: IST, day: 'numeric', month: 'short', year: 'numeric'});
export const toIstInput = (ms: number) => new Date(ms + 19_800_000).toISOString().slice(0, 16);              // value for <input type="datetime-local">
export const fromIstInput = (v: string) => Date.parse(v + ':00.000Z') - 19_800_000;                         // the same wall-clock time read as India time

/** Loads data once, and tells the page whether the person is signed out or not allowed. */
export function useLoad<T>(url: string | null, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'signedout' | 'denied' | 'error'>('loading');
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!url) return;
    let live = true;
    api(url).then(j => { if (live) { setData(j); setState('ok'); } }).catch(e => { if (!live) return; setError(e.message); setState(e.status === 403 ? (/sign in/i.test(e.message) ? 'signedout' : 'denied') : e.status === 404 ? 'denied' : 'error'); });
    return () => { live = false; };
  }, [url, tick, ...deps]);
  return {data, state, error, reload: () => setTick(t => t + 1)};
}

import {signInHref} from '@/lib/nav';
export function Gate({state, error, children, who = 'learner'}: {state: string; error: string; children: React.ReactNode; who?: string}) {
  if (state === 'loading') return <Skeleton kind="list" />;
  if (state === 'signedout') return <p role="alert">Your session has ended or you are not signed in. Please <a href={signInHref(typeof location !== 'undefined' ? location.pathname + location.search : null)}>sign in</a> to continue; you will come back to this page.</p>;
  if (state === 'denied') return <p role="alert">{who === 'staff' ? 'This page is not available to your account.' : 'We could not find that.'} {error}</p>;
  if (state === 'error') return <p role="alert">{error || 'Something went wrong. Please try again.'}</p>;
  return <>{children}</>;
}

export function Msg({m}: {m: {t: 'ok' | 'err'; m: string} | null}) {
  return m ? <p className={'st-msg ' + m.t} role={m.t === 'err' ? 'alert' : 'status'}>{m.m}</p> : null;
}

import {AppBar} from './app-bar';
import {Skeleton} from '@tech-adivas-tass/platform-kit/ui/skeleton';
/** The signed-in frame (top bar and left navigation) now comes from the page layout; this stays so pages need no change. */
export function PortalNav(_props: {kind: 'learner' | 'trainer' | 'parent'}) { return null; }
