/** A loading placeholder in the shape of the page it stands in for: one calm shimmer instead of the word "Loading…". Announced once to screen readers. */
export function Skeleton({kind = 'page', rows = 4}: {kind?: 'page' | 'list' | 'cards' | 'form'; rows?: number}) {
  const line = (i: number, w = [92, 78, 86, 64, 72][i % 5]) => <span key={i} className="sk-line" style={{width: w + '%'}} />;
  return (
    <div className={'sk sk--' + kind} role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading…</span>
      {(kind === 'page' || kind === 'cards') && <div className="sk-tiles" aria-hidden="true">{[0, 1, 2, 3].map(i => <div key={i} className="sk-tile"><span className="sk-dot" /><span className="sk-stack"><span className="sk-line sk-line--sm" style={{width: '60%'}} /><span className="sk-line sk-line--lg" style={{width: '38%'}} /></span></div>)}</div>}
      {kind !== 'cards' && <div className="sk-panel" aria-hidden="true">{kind === 'form' ? Array.from({length: Math.max(3, rows - 1)}, (_, i) => <span key={i} className="sk-field"><span className="sk-line sk-line--sm" style={{width: '30%'}} /><span className="sk-input" /></span>) : Array.from({length: rows}, (_, i) => line(i))}</div>}
    </div>
  );
}
