'use client';
import {Children, useEffect, useRef, useState} from 'react';
import {ChevronLeft, ChevronRight, Pause, Play} from 'lucide-react';

/**
 * Featured programmes in the hero. The first slide is readable with no script; the rest are in the page for search engines and screen readers but inert until shown.
 * It does not turn by itself (the hero is still); the play button starts a seven-second rotation, which stops while the pointer or keyboard focus is inside it or the tab is hidden, never starts for people who ask for reduced motion,
 * and has an always-visible pause button (a moving region must be stoppable). Arrow buttons, dots and a swipe move it by hand.
 */
export function HeroCarousel({labels, children}: {labels: string[]; children: React.ReactNode}) {
  const slides = Children.toArray(children).filter(Boolean), n = slides.length;
  const [i, setI] = useState(0), [auto, setAuto] = useState(false), [hold, setHold] = useState(false), touch = useRef<number | null>(null);
  const go = (k: number) => setI(((k % n) + n) % n);
  useEffect(() => { if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setAuto(false); }, []);
  useEffect(() => {
    if (!auto || hold || n < 2) return;
    const t = setInterval(() => { if (!document.hidden) setI(x => (x + 1) % n); }, 7000);
    return () => clearInterval(t);
  }, [auto, hold, n]);
  if (n === 0) return null;
  return (
    <div className="ui-car" role="region" aria-roledescription="carousel" aria-label="Featured programmes"
      onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}
      onTouchStart={e => { touch.current = e.touches[0].clientX; }} onTouchEnd={e => { if (touch.current === null) return; const dx = e.changedTouches[0].clientX - touch.current; touch.current = null; if (Math.abs(dx) > 45) { setAuto(false); go(i + (dx < 0 ? 1 : -1)); } }}
      onKeyDown={e => { if (e.key === 'ArrowRight') { setAuto(false); go(i + 1); } else if (e.key === 'ArrowLeft') { setAuto(false); go(i - 1); } }}>
      <div className="ui-car__stage" aria-live={auto && !hold ? 'off' : 'polite'}>
        {slides.map((s, k) => <div key={k} className={'ui-car__slide' + (k === i ? ' on' : '')} role="group" aria-roledescription="slide" aria-label={`${k + 1} of ${n}: ${labels[k] ?? ''}`} aria-hidden={k !== i} inert={k !== i}>{s}</div>)}
      </div>
      {n > 1 && <div className="ui-car__ctl">
        <button type="button" className="ui-car__btn" aria-label="Previous programme" onClick={() => { setAuto(false); go(i - 1); }}><ChevronLeft size={18} aria-hidden="true" /></button>
        <div className="ui-car__dots" role="group" aria-label="Choose a programme">{slides.map((_, k) => <button key={k} type="button" className={'ui-car__dot' + (k === i ? ' on' : '')} aria-label={`Show ${labels[k] ?? 'programme ' + (k + 1)}`} aria-current={k === i ? 'true' : undefined} onClick={() => { setAuto(false); go(k); }}><span /></button>)}</div>
        <button type="button" className="ui-car__btn" aria-label="Next programme" onClick={() => { setAuto(false); go(i + 1); }}><ChevronRight size={18} aria-hidden="true" /></button>
        <button type="button" className="ui-car__btn ui-car__pause" aria-label={auto ? 'Pause automatic rotation' : 'Start automatic rotation'} onClick={() => setAuto(a => !a)}>{auto ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}</button>
      </div>}
    </div>
  );
}
