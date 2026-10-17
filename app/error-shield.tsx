'use client';
import {useEffect} from 'react';

/** The one message people see when anything fails. The exact reason goes to the logs only (browser console here, Cloud Run logs on the server). */
export const GENERIC_ERROR = 'Something went wrong. Please check your details and try again.';
const SIGN_IN = 'Please sign in to continue.';   // kept recognisable so pages can offer the sign-in link (see Gate in portal-kit)
const NO_ACCESS = 'You do not have permission to do this.';   // pages that show an access notice look for "permission"

/**
 * Wraps fetch once for the whole site: every failed call to our own /api returns the generic message instead of the server's wording,
 * with each named field still marked (so it gets a red outline) but carrying no specific text. The original response is logged.
 */
/** Signed-in areas: when the session has ended here, the person is sent to the login page (and back to this page afterwards). */
const PROTECTED = /^\/(admin|trainer|parent|recruiter|notifications)(\/|$)|^\/learn\/(?!reset|privacy)/;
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

function install() {
    const w = window as any;
    if (w.__adivasShield) return;
    const original: typeof fetch = window.fetch.bind(window);
    w.__adivasShield = true;
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const res = await original(input, init);
      const method = (init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const ours = url.startsWith('/api/') || url.startsWith(location.origin + '/api/');
      // remember that this tab is signed in, so an ended session can be told apart from a visitor who never signed in
      if (res.ok && ours && method === 'GET' && /\/api\/portal(\?|$)/.test(url)) res.clone().json().then(j => { try { if (j?.student) sessionStorage.setItem('adivas-signed-in', '1'); else sessionStorage.removeItem('adivas-signed-in'); } catch { /* optional */ } }).catch(() => {});
      if (res.ok || !ours || !(res.headers.get('content-type') || '').includes('application/json')) return res;
      let body: any;
      try { body = await res.clone().json(); } catch { return res; }
      if (!body || typeof body !== 'object' || typeof body.error !== 'string') return res;
      console.warn('[ADIVAS] request failed', {url, status: res.status, error: body.error, fields: body.fields});
      if (res.status === 401 || res.status === 403) void sessionGone(original);
      const signIn = (res.status === 401 || res.status === 403) && /sign in/i.test(body.error);
      const fields = body.fields && typeof body.fields === 'object' ? Object.fromEntries(Object.keys(body.fields).map(k => [k, GENERIC_ERROR])) : undefined;
      const safe = {...body, error: signIn ? SIGN_IN : res.status === 403 ? NO_ACCESS : GENERIC_ERROR, ...(fields ? {fields} : {})};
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

export function ErrorShield() { useEffect(install, []); return null; }
