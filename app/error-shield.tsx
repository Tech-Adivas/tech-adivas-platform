'use client';
import {useEffect, useState} from 'react';

/** The one message people see when anything fails. The exact reason goes to the logs only (browser console here, Cloud Run logs on the server). */
export const GENERIC_ERROR = 'Something went wrong. Please check your details and try again.';
export const OFFLINE_ERROR = 'You appear to be offline. Please check your internet connection and try again.';
export const BUSY_ERROR = 'The service is busy or temporarily unavailable. Please wait a minute and try again.';
export const SLOW_DOWN_ERROR = 'Too many requests. Please wait a minute and try again.';
export const TIMEOUT_ERROR = 'The request took too long. Please try again.';
const SIGN_IN = 'Please sign in to continue.';   // kept recognisable so pages can offer the sign-in link (see Gate in portal-kit)
const NO_ACCESS = 'You do not have permission to do this.';   // pages that show an access notice look for "permission"

/**
 * Wraps fetch once for the whole site: every failed call to our own /api returns the generic message instead of the server's wording,
 * with each named field still marked (so it gets a red outline) but carrying no specific text. The original response is logged.
 */
/** Signed-in areas: when the session has ended here, the person is sent to the login page (and back to this page afterwards). */
const PROTECTED = /^\/(admin|trainer|parent|notifications)(\/|$)|^\/learn\/(?!reset|privacy)/;
let checking = false;
async function sessionGone(original: typeof fetch) {
  if (checking || !PROTECTED.test(location.pathname)) return;
  checking = true;
  try {
    const who = await original('/api/portal', {cache: 'no-store'}).then(r => r.json()).catch(() => null);
    if (who && !who.student) {
      // "Your session has ended" only for someone who was signed in in this tab; a visitor who never signed in just sees the login page
      let was = false; try { was = sessionStorage.getItem('adivas-signed-in') === '1'; sessionStorage.removeItem('adivas-signed-in'); } catch { /* storage may be blocked */ }
      location.replace('/learn?' + (was ? 'expired=1&' : '') + 'next=' + encodeURIComponent(location.pathname + location.search));
    }
  } finally { checking = false; }
}

let lastTarget: HTMLElement | null = null;
/** After a rejected save, outline in red the empty or invalid required fields of the form or panel the person was working in, plus any field the server named. */
function markFailed(fields?: Record<string, string>, status = 400) {
  setTimeout(() => {
    const t = (document.activeElement as HTMLElement | null)?.closest('form,dialog,section,article') ? document.activeElement as HTMLElement : lastTarget;
    const box = t?.closest('form') || t?.closest('dialog,section,article,main') || document.body;
    const bad: HTMLElement[] = [];
    box.querySelectorAll<HTMLInputElement>('input,select,textarea').forEach(el => {
      if (el.disabled || ['hidden', 'submit', 'button'].includes(el.type) || el.closest('[aria-hidden=true],[inert]')) return;
      const named = fields && (fields[el.name] !== undefined || (el.id && fields[el.id] !== undefined));
      const required = el.required || el.getAttribute('aria-required') === 'true';
      const empty = el.type === 'checkbox' || el.type === 'radio' ? el.required && !el.checked : !el.value.trim();
      if (named || (required && (empty || !el.checkValidity()))) { el.setAttribute('aria-invalid', 'true'); bad.push(el); }
    });
    // a rejected sign-in, code or other entry in a plain form with nothing specific to point at: outline what was typed, since that is what must be corrected
    if (!bad.length && box.tagName === 'FORM' && (status === 400 || status === 401 || status === 409)) box.querySelectorAll<HTMLInputElement>('input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=file]):not([type=search]),textarea').forEach(el => { if (!el.disabled && el.value.trim() && !el.readOnly && !el.closest('[aria-hidden=true],[inert]')) { el.setAttribute('aria-invalid', 'true'); bad.push(el); } });
    bad[0]?.focus?.({preventScroll: false});
  }, 50);
}

function install() {
    const w = window as any;
    if (w.__adivasShield) return;
    const original: typeof fetch = window.fetch.bind(window);
    w.__adivasShield = true;
    document.addEventListener('pointerdown', e => { lastTarget = e.target as HTMLElement; }, true);
    document.addEventListener('keydown', e => { if (e.key === 'Enter') lastTarget = e.target as HTMLElement; }, true);
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      let res: Response;
      try { res = await original(input, init); }
      catch (e) {
        // A network failure (no connection, dropped request, timeout). Only our own /api calls are reworded; an aborted request is the caller's choice and passes through.
        const u = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        if ((e as Error)?.name === 'AbortError' || !(u.startsWith('/api/') || u.startsWith(location.origin + '/api/'))) throw e;
        console.warn('[ADIVAS] network failure', {url: u});
        throw new TypeError(navigator.onLine === false ? OFFLINE_ERROR : 'Failed to fetch');
      }
      const method = (init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const ours = url.startsWith('/api/') || url.startsWith(location.origin + '/api/');
      // remember that this tab is signed in, so an ended session can be told apart from a visitor who never signed in
      if (res.ok && ours && method === 'GET' && /\/api\/portal(\?|$)/.test(url)) res.clone().json().then(j => { try { if (j?.student) sessionStorage.setItem('adivas-signed-in', '1'); else sessionStorage.removeItem('adivas-signed-in'); } catch { /* optional */ } }).catch(() => {});
      // A server that is down or overloaded may answer with an HTML page or nothing; people still get a plain, specific message.
      if (!res.ok && ours && !(res.headers.get('content-type') || '').includes('application/json') && [429, 502, 503, 504].includes(res.status)) {
        console.warn('[ADIVAS] request failed', {url, status: res.status});
        return new Response(JSON.stringify({error: res.status === 429 ? SLOW_DOWN_ERROR : BUSY_ERROR}), {status: res.status, statusText: res.statusText, headers: {'content-type': 'application/json'}});
      }
      if (res.ok || !ours || !(res.headers.get('content-type') || '').includes('application/json')) return res;
      let body: any;
      try { body = await res.clone().json(); } catch { return res; }
      if (!body || typeof body !== 'object' || typeof body.error !== 'string') return res;
      console.warn('[ADIVAS] request failed', {url, status: res.status, error: body.error, fields: body.fields});
      if (res.status === 401 || res.status === 403) void sessionGone(original);
      const signIn = (res.status === 401 || res.status === 403) && /sign in/i.test(body.error);
      const fields = body.fields && typeof body.fields === 'object' ? Object.fromEntries(Object.keys(body.fields).map(k => [k, GENERIC_ERROR])) : undefined;
      // A staff screen that asked for the reason (see api() in portal-kit) keeps the server's wording for an ordinary rejection, such as a clash or a closed batch.
      if (method !== 'GET' && (res.status === 400 || res.status === 409) && new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined)).get('x-show-reason') === '1') return res;
      const safe = {...body, error: signIn ? SIGN_IN : res.status === 403 ? NO_ACCESS : res.status === 429 ? SLOW_DOWN_ERROR : res.status === 408 || res.status === 504 ? TIMEOUT_ERROR : res.status >= 502 && res.status <= 503 ? BUSY_ERROR : GENERIC_ERROR, ...(fields ? {fields} : {})};
      if (method !== 'GET' && (res.status === 400 || res.status === 401 || res.status === 409)) markFailed(body.fields, res.status);
      return new Response(JSON.stringify(safe), {status: res.status, statusText: res.statusText, headers: res.headers});
    };
}
// Installed when this module loads in the browser, before any page's first request.
if (typeof window !== 'undefined') {
  install();
  // an idle tab: check when the person comes back to it, and every two minutes while it is open
  const original = window.fetch;
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void sessionGone(original); });
  setInterval(() => { if (document.visibilityState === 'visible') void sessionGone(original); }, 120_000);
}

/** Installs the fetch wrapper and shows a slim notice while the browser has no connection (it hides itself when the connection returns). */
export function ErrorShield() {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    install();
    const set = () => setOffline(navigator.onLine === false);
    set(); window.addEventListener('online', set); window.addEventListener('offline', set);
    return () => { window.removeEventListener('online', set); window.removeEventListener('offline', set); };
  }, []);
  return offline ? <div className="net-banner" role="status" aria-live="polite">{OFFLINE_ERROR}</div> : null;
}
