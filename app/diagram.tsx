import type {Diagram as D, Bi} from '@/lib/course-content';

export type Lang = 'en' | 'ta';

/**
 * Structured diagrams rendered as semantic HTML (not images): text wraps in Tamil and English, scales on phones,
 * is selectable and readable by screen readers. `alt` becomes the figure's accessible name.
 */
export function Diagram({d, lang = 'en'}: {d: D; lang?: Lang}) {
  const t = (b: Bi) => b[lang] || b.en;
  const body = (() => {
    switch (d.kind) {
      case 'flow':
        return <ol className="dg-flow">{d.nodes.map((n, i) => <li key={i}><span className="dg-n">{i + 1}</span>{t(n)}</li>)}{d.loop && <li className="dg-loop" aria-hidden="true">↺</li>}</ol>;
      case 'layers':
        return <ol className="dg-layers">{d.nodes.map((n, i) => <li key={i} style={{marginInlineStart: i * 14}}>{t(n)}</li>)}</ol>;
      case 'cycle':
        return <ol className="dg-cycle">{d.nodes.map((n, i) => <li key={i}><span className="dg-n">{i + 1}</span>{t(n)}</li>)}<li className="dg-loop" aria-hidden="true">↻</li></ol>;
      case 'hub':
        return <div className="dg-hub"><div className="dg-center">{t(d.center)}</div><ul>{d.nodes.map((n, i) => <li key={i}>{t(n)}</li>)}</ul></div>;
      case 'compare':
        return <div className="dg-compare">{[d.left, d.right].map((s, i) => <section key={i}><h4>{t(s.title)}</h4><ul>{s.items.map((x, j) => <li key={j}>{t(x)}</li>)}</ul></section>)}</div>;
      case 'table':
        return <div className="dg-table"><table><thead><tr>{d.head.map((h, i) => <th key={i} scope="col">{h}</th>)}</tr></thead><tbody>{d.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div>;
    }
  })();
  return (
    <figure className="dg" role="group" aria-label={t(d.alt)} lang={lang === 'ta' ? 'ta' : 'en'}>
      {body}
      {d.caption && <figcaption>{t(d.caption)}</figcaption>}
    </figure>
  );
}
