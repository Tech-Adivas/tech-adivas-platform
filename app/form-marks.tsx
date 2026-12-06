'use client';
import {useEffect} from 'react';
import {GENERIC_ERROR} from './error-shield';

/**
 * Site-wide form behaviour, so every form looks and fails the same way:
 *  - a field that is required (the `required` attribute or aria-required) gets a red * after its label text;
 *  - when a form has invalid fields, one generic message appears at its top (the exact reasons are logged, never shown).
 */
export function FormMarks() {
  useEffect(() => {
    const labelFor = (el: HTMLElement) => el.closest('label') || (el.id ? document.querySelector<HTMLLabelElement>(`label[for="${CSS.escape(el.id)}"]`) : null);
    const mark = () => {
      document.querySelectorAll<HTMLElement>('input[required],select[required],textarea[required],[aria-required=true]').forEach(el => {
        if ((el as HTMLInputElement).type === 'checkbox' || (el as HTMLInputElement).type === 'radio' || (el as HTMLInputElement).type === 'hidden') return;
        const label = labelFor(el); if (!label || label.querySelector('.req-star')) return;
        // the star goes right after the label's own words (the first text node or text-only child), before the input
        const textNode = [...label.childNodes].find(n => (n.nodeType === 3 && n.textContent!.trim()) || (n.nodeType === 1 && !(n as Element).matches('input,select,textarea,button,div,small') && (n as Element).textContent!.trim()));
        const star = document.createElement('span'); star.className = 'req-star'; star.setAttribute('aria-hidden', 'true'); star.textContent = ' *';
        if (!textNode) { label.prepend(star); return; }
        if (textNode.nodeType === 1) { (textNode as Element).append(star); return; }
        // a bare text node: keep it (React still owns and updates it) but move it into an inline wrapper with the star, so grid labels keep them on one line
        const wrap = document.createElement('span'); wrap.className = 'req-label'; label.insertBefore(wrap, textNode); wrap.append(textNode, star);
      });
      document.querySelectorAll('.req-star').forEach(s => { const l = s.closest('label'); if (l && !l.querySelector('[required],[aria-required=true]') && !(l.htmlFor && document.getElementById(l.htmlFor)?.matches('[required],[aria-required=true]'))) s.remove(); });
      document.querySelectorAll('form').forEach(f => {
        const own = f.querySelector('.au-err, .st-msg.err, .lf-error, .cc-error'), bad = !own && f.querySelector('[aria-invalid="true"]'), box = f.querySelector(':scope > .form-generic-err');
        if (bad && !box) { const p = document.createElement('p'); p.className = 'form-generic-err'; p.setAttribute('role', 'alert'); p.textContent = GENERIC_ERROR; f.prepend(p); }
        else if (!bad && box) box.remove();
      });
    };
    let queued = false;
    const mo = new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; mo.disconnect(); mark(); mo.observe(document.body, opts); }); } });
    const opts = {subtree: true, childList: true, attributes: true, attributeFilter: ['required', 'aria-required', 'aria-invalid']};
    // Any form that fails validation (native or client-side) gets its failing fields outlined in red; each clears as soon as it is valid again.
    const fieldsOf = (f: HTMLFormElement) => [...f.elements].filter((e): e is HTMLInputElement => /^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName) && !['hidden', 'submit', 'button'].includes((e as HTMLInputElement).type) && !(e as HTMLInputElement).disabled && !e.closest('[aria-hidden=true],[inert]'));
    const flag = (el: HTMLElement, bad: boolean) => { if (bad) el.setAttribute('aria-invalid', 'true'); else if (el.getAttribute('aria-invalid') === 'true') el.removeAttribute('aria-invalid'); };
    const onSubmit = (e: Event) => { const f = e.target as HTMLFormElement; if (f?.tagName !== 'FORM') return; for (const el of fieldsOf(f)) flag(el, !el.checkValidity()); };
    const onInvalid = (e: Event) => { const el = e.target as HTMLElement; if (el?.closest('form') && !el.closest('[aria-hidden=true],[inert]')) flag(el, true); };
    const onEdit = (e: Event) => { const el = e.target as HTMLInputElement; if (el?.getAttribute?.('aria-invalid') === 'true' && el.checkValidity?.()) flag(el, false); };
    document.addEventListener('submit', onSubmit, true); document.addEventListener('invalid', onInvalid, true); document.addEventListener('input', onEdit, true); document.addEventListener('change', onEdit, true);
    mark(); mo.observe(document.body, opts);
    return () => { mo.disconnect(); document.removeEventListener('submit', onSubmit, true); document.removeEventListener('invalid', onInvalid, true); document.removeEventListener('input', onEdit, true); document.removeEventListener('change', onEdit, true); };
  }, []);
  return null;
}
