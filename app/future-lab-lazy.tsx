'use client';
import {lazy, Suspense, useEffect, useRef, useState} from 'react';

import type {LabTab} from './future-lab';
const Canvas = lazy(() => import('./idea-canvas').then(m => ({default:m.IdeaCanvas})));
const Lab = lazy(() => import('./future-lab').then(m => ({default: m.FutureLab})));

/** Loads the connected playground near the viewport; restricted legacy demos remain available to explicit callers. */
export function FutureLabLazy({only}: {only?: LabTab[]} = {}) {
  const box = useRef<HTMLDivElement>(null), [show, setShow] = useState(false);
  useEffect(() => {
    const el = box.current; if (!el) return;
    if (!('IntersectionObserver' in window)) { setShow(true); return; }
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { setShow(true); io.disconnect(); } }, {rootMargin: '400px 0px'});
    io.observe(el); return () => io.disconnect();
  }, []);
  return <div ref={box} className="fl-slot">{show ? <Suspense fallback={<p className="fl-loading" role="status">Loading the Future Lab…</p>}>{only?.length ? <Lab only={only} /> : <Canvas />}</Suspense> : <p className="fl-loading">The Future Lab loads as you scroll. It needs JavaScript.</p>}</div>;
}
