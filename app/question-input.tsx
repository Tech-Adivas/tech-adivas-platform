'use client';
import {useEffect, useRef, useState} from 'react';
import {GripVertical} from 'lucide-react';
import {Diagram, type Lang} from './diagram';

type Q = {id: string; type: 'mcq' | 'multi' | 'sequence' | 'match'; marks: number; skill: string; diagram?: any; en: any; ta: any};
const T = {
  en: {up: 'Move up', down: 'Move down', choose: 'Choose…', pick: 'Select all that apply.', drag: 'Drag the steps into the right order. With a keyboard, focus a handle and press the up or down arrow.', handle: 'Drag to reorder'},
  ta: {up: 'மேலே நகர்த்து', down: 'கீழே நகர்த்து', choose: 'தேர்ந்தெடுங்கள்…', pick: 'பொருந்தும் அனைத்தையும் தேர்ந்தெடுக்கவும்.', drag: 'படிகளை இழுத்து சரியான வரிசையில் வையுங்கள். விசைப்பலகையில், கைப்பிடியைத் தேர்ந்தெடுத்து மேல் அல்லது கீழ் அம்புக்குறியை அழுத்தவும்.', handle: 'இழுத்து வரிசைப்படுத்துங்கள்'},
};

/**
 * Renders one question (mcq, multi, sequence, match) in the chosen language. Responses use DISPLAYED positions, which the server maps back.
 * Controlled: `value` and `onChange` belong to the caller, so switching language never loses an answer.
 */
export function QuestionInput({q, lang, value, onChange, disabled}: {q: Q; lang: Lang; value: any; onChange: (v: any) => void; disabled?: boolean}) {
  const l = q[lang], t = T[lang];
  return (
    <div className="qi" lang={lang === 'ta' ? 'ta' : 'en'}>
      {l.scenario && <pre className="qz-sc">{l.scenario}</pre>}
      <h2 style={{fontSize: '1.125rem'}}>{l.q}</h2>
      {q.diagram && <Diagram d={q.diagram} lang={lang} />}
      {(q.type === 'mcq' || q.type === 'multi') && <fieldset className="qz-opts" disabled={disabled}><legend className="sr-only">{l.q}</legend>{q.type === 'multi' && <p>{t.pick}</p>}
        {l.options.map((o: string, i: number) => { const on = q.type === 'mcq' ? value === i : Array.isArray(value) && value.includes(i); return (
          <label key={i}><input type={q.type === 'mcq' ? 'radio' : 'checkbox'} name={q.id} checked={on} onChange={() => q.type === 'mcq' ? onChange(i) : onChange(on ? value.filter((x: number) => x !== i) : [...(Array.isArray(value) ? value : []), i])} /> {o}</label>); })}</fieldset>}
      {q.type === 'sequence' && <SequenceInput items={l.items} value={value} onChange={onChange} disabled={disabled} t={t} />}
      {q.type === 'match' && <div className="qz-match">{l.lefts.map((left: string, i: number) => <label key={i}><span>{left}</span>
        <select disabled={disabled} value={Array.isArray(value) && value[i] >= 0 ? value[i] : ''} onChange={e => { const v = Array.isArray(value) ? [...value] : l.lefts.map(() => -1); v[i] = e.target.value === '' ? -1 : Number(e.target.value); onChange(v); }}>
          <option value="">{t.choose}</option>{l.rights.map((r: string, d: number) => <option key={d} value={d}>{r}</option>)}</select></label>)}</div>}
    </div>
  );
}

/**
 * Put the steps in order by dragging them (mouse, finger or pen). A focusable handle also moves a step with the up and down arrow keys, so the question works without a pointer.
 * The answer is the list of displayed positions, as before.
 */
export function SequenceInput({items, value, onChange, disabled, t, status}: {items: string[]; value: any; onChange: (v: number[]) => void; disabled?: boolean; t: {drag: string; handle: string; up: string; down: string}; status?: (item: number, pos: number) => string}) {
  const order: number[] = Array.isArray(value) && value.length === items.length ? value : items.map((_, i) => i);
  const rows = useRef<(HTMLLIElement | null)[]>([]), [dragging, setDragging] = useState<number | null>(null);   // the item being dragged (by item index)
  const moveTo = (item: number, to: number) => { const from = order.indexOf(item); if (from < 0 || to === from) return; const o = [...order]; o.splice(from, 1); o.splice(to, 0, item); onChange(o); };
  const live = useRef({order, moveTo}); live.current = {order, moveTo};
  // While a step is held, follow the pointer on the whole window (the row is re-ordered in the page, which would drop a capture set on the handle).
  useEffect(() => {
    if (dragging === null) return;
    const move = (e: PointerEvent) => {
      const ys = rows.current.map(r => { const b = r?.getBoundingClientRect(); return b ? b.top + b.height / 2 : 0; });
      let to = 0; for (let i = 0; i < ys.length; i++) if (e.clientY > ys[i]) to = i;   // the last row whose middle the pointer has passed
      live.current.moveTo(dragging, e.clientY < ys[0] ? 0 : to);
    };
    const end = () => setDragging(null);
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); };
  }, [dragging]);
  return (
    <div>
      <p className="qz-hint">{t.drag}</p>
      <ol className="qz-seq">{order.map((d, pos) => (
        <li key={d} ref={el => { rows.current[pos] = el; }} className={(dragging === d ? 'dragging ' : '') + (status ? status(d, pos) : '')}>
          <span className="qz-n" aria-hidden="true">{pos + 1}</span><span className="qz-t">{items[d]}</span>
          <button type="button" className="qz-grip" disabled={disabled} aria-label={`${t.handle}: ${items[d]}. ${pos + 1}`} title={t.handle}
            onPointerDown={e => { if (disabled) return; e.preventDefault(); setDragging(d); }}
            onKeyDown={e => { if (e.key === 'ArrowUp' && pos > 0) { e.preventDefault(); moveTo(d, pos - 1); } if (e.key === 'ArrowDown' && pos < order.length - 1) { e.preventDefault(); moveTo(d, pos + 1); } }}>
            <GripVertical size={20} aria-hidden="true" /></button>
        </li>))}</ol>
    </div>
  );
}
