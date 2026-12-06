'use client';
import {useState} from 'react';
import {ArrowUpRight, Table2, BarChart3, Sparkles} from 'lucide-react';
import './styles/ui.css';

/* "Try a little. Discover a lot.": a tiny, fictional activity. Nothing is sent, saved or scored; it only explains in plain words which skill each way of looking at the data uses. */
type Pick = {id: string; label: string; skill: string; why: string; course: string; href: string};
const ICON = {sheet: Table2, chart: BarChart3, ai: Sparkles};

export function SampleActivity({picks}: {picks: (Pick & {icon: keyof typeof ICON})[]}) {
  const [on, setOn] = useState<string | null>(null);
  const cur = picks.find(p => p.id === on);
  return (
    <div className="ui-sa">
      <p className="ui-sa__tag">Sample activity · fictional data</p>
      <p className="ui-sa__q" id="sa-q">A shop has sales data. What would you explore first?</p>
      <div className="ui-sa__chips" role="group" aria-labelledby="sa-q">
        {picks.map(p => { const Icon = ICON[p.icon]; return <button key={p.id} type="button" className="ui-sa__chip" aria-pressed={on === p.id} onClick={() => setOn(p.id)}><Icon size={18} aria-hidden="true" /><span>{p.label}</span></button>; })}
      </div>
      <div className="ui-sa__out" role="status" aria-live="polite">
        {cur ? <><p><b>{cur.skill}.</b> {cur.why}</p><a href={cur.href}>{cur.course} <ArrowUpRight size={15} aria-hidden="true" /></a></> : <p className="ui-hint">Choose one to see the skill it uses.</p>}
      </div>
    </div>
  );
}
