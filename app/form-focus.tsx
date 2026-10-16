'use client';
import {useEffect} from 'react';

/**
 * After any form is submitted, if it shows an error (a field marked invalid, or an alert message), bring the first one into view and move focus to it.
 * Long forms otherwise look as if "nothing happened" when the problem is above the button. Works for every form on the site without each form doing it itself.
 */
export function FormErrorFocus() {
  useEffect(() => {
    let pending: {form: HTMLFormElement; at: number} | null = null;
    const quiet = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const onSubmit = (e: Event) => { const f = e.target as HTMLElement; if (f?.tagName === 'FORM') pending = {form: f as HTMLFormElement, at: Date.now()}; };
    const visible = (el: Element) => { const r = (el as HTMLElement).getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const check = () => {
      if (!pending) return; if (Date.now() - pending.at > 3000) { pending = null; return; }
      const f = pending.form, root = f.closest('main') ?? document.body;
      const field = [...f.querySelectorAll<HTMLElement>('[aria-invalid="true"]')].find(visible);
      const alertEl = field ? null : [...root.querySelectorAll<HTMLElement>('.fld-err, .lf-error, .st-msg.err, [role=alert]')].find(el => visible(el) && el.textContent?.trim());
      const target = field ?? (alertEl && (alertEl.closest('label')?.querySelector<HTMLElement>('input,select,textarea') ?? alertEl));
      if (!target) return;
      pending = null;
      target.scrollIntoView({block: 'center', behavior: quiet ? 'auto' : 'smooth'});
      if (!target.matches('input,select,textarea,button,a,[tabindex]')) target.setAttribute('tabindex', '-1');
      target.focus({preventScroll: true});
    };
    const mo = new MutationObserver(() => { if (pending) requestAnimationFrame(check); });
    mo.observe(document.body, {subtree: true, childList: true, attributes: true, attributeFilter: ['aria-invalid']});
    // Forms that use the browser's own checks (a required field left empty): the browser focuses the first bad field, but may leave it at the edge of the screen. Centre it.
    let settling = false;
    const onInvalid = (e: Event) => {
      if (settling) return; settling = true; const el = e.target as HTMLElement;
      requestAnimationFrame(() => { el.scrollIntoView({block: 'center', behavior: quiet ? 'auto' : 'smooth'}); setTimeout(() => { settling = false; }, 300); });
    };
    document.addEventListener('submit', onSubmit, true);
    document.addEventListener('invalid', onInvalid, true);
    return () => { mo.disconnect(); document.removeEventListener('submit', onSubmit, true); document.removeEventListener('invalid', onInvalid, true); };
  }, []);
  return null;
}
