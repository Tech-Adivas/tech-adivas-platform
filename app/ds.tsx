import type {ReactNode} from 'react';
import type {LucideIcon} from 'lucide-react';

/** ADIVAS workspace design system: small, accessible building blocks used by every role's screens. */
export type Tone = 'neutral' | 'brand' | 'ok' | 'warn' | 'info' | 'danger';

export function PageHeader({eyebrow, title, subtitle, actions}: {eyebrow?: string; title: ReactNode; subtitle?: ReactNode; actions?: ReactNode}) {
  return <header className="ds-head"><div>{eyebrow && <p className="ds-eyebrow">{eyebrow}</p>}<h1>{title}</h1>{subtitle && <p className="ds-sub">{subtitle}</p>}</div>{actions && <div className="ds-head-actions">{actions}</div>}</header>;
}

export function Card({title, action, children, className = '', pad = true}: {title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; pad?: boolean}) {
  return <section className={`ds-card ${pad ? '' : 'ds-flush'} ${className}`}>{(title || action) && <div className="ds-card-head">{title && <h2>{title}</h2>}{action && <div>{action}</div>}</div>}{children}</section>;
}

export function Stat({label, value, hint, icon: Icon, tone = 'neutral', href}: {label: string; value: ReactNode; hint?: ReactNode; icon?: LucideIcon; tone?: Tone; href?: string}) {
  const body = <><span className={`ds-stat-icon tone-${tone}`}>{Icon && <Icon size={18} aria-hidden="true" />}</span><span className="ds-stat-body"><span className="ds-stat-label">{label}</span><strong className="ds-stat-value">{value}</strong>{hint && <span className="ds-stat-hint">{hint}</span>}</span></>;
  return href ? <a className="ds-stat" href={href}>{body}</a> : <div className="ds-stat">{body}</div>;
}

export function Chip({tone = 'neutral', children}: {tone?: Tone; children: ReactNode}) { return <span className={`ds-chip tone-${tone}`}>{children}</span>; }

/** A circular progress indicator. `value` is 0 to 100. */
export function Ring({value, size = 88, stroke = 9, label, sub}: {value: number; size?: number; stroke?: number; label?: ReactNode; sub?: ReactNode}) {
  const v = Math.max(0, Math.min(100, Math.round(value))), r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return (
    <div className="ds-ring" style={{width: size, height: size}} role="img" aria-label={`${v}% complete`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true"><circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--ds-line)" strokeWidth={stroke} /><circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--ds-brand)" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${(c * v) / 100} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} /></svg>
      <div className="ds-ring-text"><strong>{label ?? `${v}%`}</strong>{sub && <small>{sub}</small>}</div>
    </div>
  );
}

/** A tiny trend line; with fewer than two points it shows nothing rather than inventing a trend. */
export function Spark({points, w = 120, h = 36}: {points: number[]; w?: number; h?: number}) {
  if (points.length < 2) return null;
  const lo = Math.min(...points), hi = Math.max(...points), span = hi - lo || 1, pad = 3;
  const xy = points.map((p, i) => [pad + (i * (w - 2 * pad)) / (points.length - 1), h - pad - ((p - lo) / span) * (h - 2 * pad)]);
  return <svg className="ds-spark" width={w} height={h} style={{width: "100%", maxWidth: w}} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Trend: ${points.join(', ')}`}><polyline fill="none" stroke="var(--ds-brand)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" points={xy.map(p => p.join(',')).join(' ')} /><circle cx={xy[xy.length - 1][0]} cy={xy[xy.length - 1][1]} r="3" fill="var(--ds-brand)" /></svg>;
}

/** Horizontal bars for a few labelled values (enrolment by course, leads by stage, and so on). */
export function Bars({items, max}: {items: {label: string; value: number; hint?: string; tone?: Tone}[]; max?: number}) {
  const top = max ?? Math.max(1, ...items.map(i => i.value));
  return <ul className="ds-bars">{items.map(i => <li key={i.label}><span className="ds-bar-label">{i.label}</span><span className="ds-bar-track"><span className={`ds-bar-fill tone-${i.tone ?? 'brand'}`} style={{width: `${Math.max(2, (i.value / top) * 100)}%`}} /></span><span className="ds-bar-value">{i.value}{i.hint ? <small> {i.hint}</small> : null}</span></li>)}</ul>;
}

/** A row of steps (weeks of a course, stages of a pipeline). */
export function Stepper({steps}: {steps: {label: string; state: 'done' | 'current' | 'todo'; sub?: string; href?: string}[]}) {
  return <ol className="ds-steps">{steps.map((s, i) => <li key={i} className={`ds-step is-${s.state}`} aria-current={s.state === 'current' ? 'step' : undefined}>
    <span className="ds-step-dot" aria-hidden="true">{s.state === 'done' ? '✓' : i + 1}</span><span className="ds-step-text"><strong>{s.href ? <a href={s.href}>{s.label}</a> : s.label}</strong>{s.sub && <small>{s.sub}</small>}</span></li>)}</ol>;
}

export function Empty({icon: Icon, title, text, action}: {icon?: LucideIcon; title: string; text?: ReactNode; action?: ReactNode}) {
  return <div className="ds-empty">{Icon && <span className="ds-empty-icon"><Icon size={26} aria-hidden="true" /></span>}<h2 className="ds-empty-title">{title}</h2>{text && <p>{text}</p>}{action && <div>{action}</div>}</div>;
}

/** A call-to-action panel that tells the person the single most useful thing to do next. */
export function NextStep({eyebrow = 'Your next step', title, text, cta, href, icon: Icon}: {eyebrow?: string; title: ReactNode; text?: ReactNode; cta: string; href: string; icon?: LucideIcon}) {
  return <section className="ds-next"><div className="ds-next-body">{Icon && <span className="ds-next-icon"><Icon size={26} aria-hidden="true" /></span>}<div><p className="ds-eyebrow on-dark">{eyebrow}</p><h2>{title}</h2>{text && <p>{text}</p>}</div></div><a className="ds-next-cta" href={href}>{cta}</a></section>;
}
