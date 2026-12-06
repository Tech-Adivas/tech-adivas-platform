import type {LucideIcon} from 'lucide-react';
import type {ReactNode} from 'react';

/** Shared building blocks for the school's inside pages, so a list of steps, stages or facts looks the same everywhere. Styles: app/styles/ui.css (ui-flow, ui-tl, ui-feat, ui-log). */
export type Block = {icon: LucideIcon; t: string; d: ReactNode};

/** A row of stages, each with an icon and a connector to the next. */
export function StageFlow({items, label = 'Stage'}: {items: Block[]; label?: string}) {
  return <ol className="ui-flow">{items.map((x, i) => <li key={x.t}>
    <span className="ui-flow__ic" aria-hidden="true"><x.icon size={22} /></span>
    <small>{label} {i + 1}</small><b>{x.t}</b><span className="ui-flow__d">{x.d}</span>
  </li>)}</ol>;
}

/** A vertical timeline: numbered steps joined by a line, each with an icon node. */
export function Timeline({items, label = 'Step'}: {items: Block[]; label?: string}) {
  return <ol className="ui-tl" style={{'--n': items.length} as React.CSSProperties}>{items.map((x, i) => <li key={x.t}>
    <span className="ui-tl__node" aria-hidden="true"><x.icon size={20} /></span>
    <div><small>{label} {i + 1}</small><b>{x.t}</b><p>{x.d}</p></div>
  </li>)}</ol>;
}

/** An icon, a title and a sentence, in a grid of 2, 3 or 4 columns. */
export function Features({items, cols = 3}: {items: Block[]; cols?: 2 | 3 | 4}) {
  return <ul className={'ui-feat ui-feat--' + cols}>{items.map(x => <li key={x.t}>
    <span className="ui-feat__ic" aria-hidden="true"><x.icon size={20} /></span><b>{x.t}</b><span>{x.d}</span>
  </li>)}</ul>;
}
