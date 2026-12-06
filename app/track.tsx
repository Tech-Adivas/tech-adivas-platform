'use client';
import {useEffect, useRef} from 'react';
import {classifySource, pageKey} from '@/lib/landing';
import {toStored, utmFromSearch, UTM_EVENTS, type CroEvent} from '@/lib/cro-events';

/** Sends one anonymous visit count (see lib/events.ts), unless the browser asks not to be tracked. Fire and forget: the page never waits for it. */
export const optedOut = () => typeof navigator === 'undefined' || (navigator as Navigator & {globalPrivacyControl?: boolean}).globalPrivacyControl === true || navigator.doNotTrack === '1' || (window as unknown as {doNotTrack?: string}).doNotTrack === '1';
export type TrackName = 'course_view' | 'path_done' | 'path_start' | 'rec_view' | 'goal' | 'route_view' | 'cta_finder' | 'cta_sample' | 'challenge_start' | 'challenge_done' | 'trial_done' | 'enquiry_start' | 'whatsapp_click' | 'phone_click' | 'visit_click' | 'landing' | CroEvent;
/** The campaign codes (utm source, medium, campaign) the visit arrived with, kept for the browser session only: first one wins, sanitised and length-limited (lib/cro-events.ts). */
function sessionUtm() {
  try {
    const have = sessionStorage.getItem('adv-utm'); if (have) return have;
    const u = utmFromSearch(location.search); if (u) sessionStorage.setItem('adv-utm', u); return u;
  } catch { return ''; }
}
/** `ref` is the course id, interest id or short code that goes with the event. Conversion events are mapped to their stored name (lib/cro-events.ts). */
export function track(name: TrackName, ref = '') {
  if (optedOut() || document.documentElement.dataset.surface === 'tcps') return;   // the TCPS site has no visit counting (its server does not offer /api/e)
  try {
    const s = toStored(name, ref), utm = UTM_EVENTS.has(s.name) ? sessionUtm() : '';
    const body = JSON.stringify({name: s.name, ref: utm ? s.ref + '~' + utm : s.ref});
    if (!(navigator.sendBeacon && navigator.sendBeacon('/api/e', new Blob([body], {type: 'application/json'})))) void fetch('/api/e', {method: 'POST', headers: {'Content-Type': 'application/json'}, body, keepalive: true});
  } catch { /* counting is never worth an error */ }
}
export function TrackView({name, refId}: {name: TrackName; refId?: string}) {
  const done = useRef('');   // development strict mode runs effects twice; one page view is one count
  useEffect(() => { const k = name + '|' + (refId ?? ''); if (done.current === k) return; done.current = k; track(name, refId); }, [name, refId]);
  return null;
}

/**
 * One listener for the whole public site: links marked data-ev="name" (and data-ref) are counted when clicked,
 * and every tel: and wa.me link is counted as a phone or WhatsApp click. Only the event name and a short code are sent.
 */
export function ClickTracker() {
  useEffect(() => {
    const on = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a,button') as HTMLElement | null; if (!a) return;
      const ev = a.dataset.ev, href = a.getAttribute('href') || '';
      if (ev) track(ev as TrackName, a.dataset.ref || '');
      else if (href.startsWith('tel:')) track('phone_click');
      else if (/^https:\/\/wa\.me\//.test(href)) track('whatsapp_click');
      else if (/google\.com\/maps/.test(href)) track('visit_click');
    };
    document.addEventListener('click', on, {capture: true});
    return () => document.removeEventListener('click', on, {capture: true});
  }, []);
  return null;
}

/** Counts the first page of a browser session once, as "source:page" (for example "google:course"). Nothing else leaves the browser; skipped when Do Not Track or Global Privacy Control is on. */
export function LandingTracker() {
  useEffect(() => {
    try {
      if (sessionStorage.getItem('adv-landed')) return;
      sessionStorage.setItem('adv-landed', '1');
      track('landing', classifySource(document.referrer, location.search, location.hostname) + ':' + pageKey(location.pathname));
    } catch { /* storage blocked: skip counting rather than count every page */ }
  }, []);
  return null;
}
