'use client';
import {useEffect, useRef} from 'react';

/** Sends one anonymous visit count (see lib/events.ts), unless the browser asks not to be tracked. Fire and forget: the page never waits for it. */
export const optedOut = () => typeof navigator === 'undefined' || (navigator as Navigator & {globalPrivacyControl?: boolean}).globalPrivacyControl === true || navigator.doNotTrack === '1' || (window as unknown as {doNotTrack?: string}).doNotTrack === '1';
export function track(name: 'course_view' | 'path_done', ref = '') {
  if (optedOut()) return;
  try { const body = JSON.stringify({name, ref}); if (!(navigator.sendBeacon && navigator.sendBeacon('/api/e', new Blob([body], {type: 'application/json'})))) void fetch('/api/e', {method: 'POST', headers: {'Content-Type': 'application/json'}, body, keepalive: true}); } catch { /* counting is never worth an error */ }
}
export function TrackView({name, refId}: {name: 'course_view' | 'path_done'; refId?: string}) {
  const done = useRef('');   // development strict mode runs effects twice; one page view is one count
  useEffect(() => { const k = name + '|' + (refId ?? ''); if (done.current === k) return; done.current = k; track(name, refId); }, [name, refId]);
  return null;
}
