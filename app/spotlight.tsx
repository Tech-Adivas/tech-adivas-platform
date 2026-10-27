'use client';
import {useEffect} from 'react';

/** Sets the pointer position on the card or hero under the mouse, so CSS can draw a soft glow that follows it. Mouse and trackpad only; touch and reduced motion do nothing. */
export function Spotlight() {
  useEffect(() => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0, x = 0, y = 0, target: Element | null = null;
    const paint = () => {
      raf = 0;
      const el = target as HTMLElement | null;
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (el.classList.contains('ui-phero')) { el.style.setProperty('--hx', ((x - r.left) / r.width * 100).toFixed(1) + '%'); el.style.setProperty('--hy', ((y - r.top) / r.height * 100).toFixed(1) + '%'); }
      else { el.style.setProperty('--mx', (x - r.left).toFixed(0) + 'px'); el.style.setProperty('--my', (y - r.top).toFixed(0) + 'px'); }
    };
    const move = (e: PointerEvent) => {
      const t = (e.target as Element | null)?.closest?.('.ui-cc, .ui-cards > li, .ui-cats button, .ui-path, .ui-phero') ?? null;
      if (!t) return;
      target = t; x = e.clientX; y = e.clientY;
      if (!raf) raf = requestAnimationFrame(paint);
    };
    document.addEventListener('pointermove', move, {passive: true});
    return () => { document.removeEventListener('pointermove', move); if (raf) cancelAnimationFrame(raf); };
  }, []);
  return null;
}
