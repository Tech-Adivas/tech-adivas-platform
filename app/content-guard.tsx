'use client';
import {useEffect} from 'react';
import './content-guard.css';

/** Lets people type in, select and copy from fields, and copy code samples: learners need those to do their work. */
const allowed = (t: EventTarget | null) => t instanceof Element && !!t.closest('input,textarea,select,pre,code,[contenteditable="true"]');
const EVENTS = ['copy', 'cut', 'contextmenu', 'dragstart', 'selectstart'] as const;

/** A faint tiled label (the learner's name and ID) so a screenshot can be traced back to an account. */
function markImage(label: string) {
  const text = label.replace(/[<>&"']/g, '').slice(0, 60);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="380" height="220"><text x="190" y="110" text-anchor="middle" transform="rotate(-24 190 110)" font-family="sans-serif" font-size="15" font-weight="600" fill="#808080" fill-opacity="0.16">${text}</text></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** Blocks selecting, copying, dragging, right-click and printing of the page content; adds a watermark when a label is given. */
export function ContentGuard({watermark}: {watermark?: string | null}) {
  useEffect(() => {
    const root = document.documentElement, stop = (e: Event) => { if (!allowed(e.target)) e.preventDefault(); };
    root.classList.add('protect-on');
    EVENTS.forEach(n => document.addEventListener(n, stop));
    return () => { root.classList.remove('protect-on'); EVENTS.forEach(n => document.removeEventListener(n, stop)); };
  }, []);
  return watermark ? <div className="protect-mark" aria-hidden="true" style={{backgroundImage: markImage(watermark)}} /> : null;
}
