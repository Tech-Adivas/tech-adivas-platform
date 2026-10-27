/** A quiet network graphic behind the hero: nodes and links in blue, with a few coral nodes. Decorative only (aria-hidden); its pulse stops under reduced motion. Styles: styles/ui.css (ui-hero-art). */
const N: [number, number][] = [[470, 150], [570, 90], [680, 170], [770, 100], [520, 260], [640, 290], [750, 270], [590, 380], [700, 410], [790, 350], [450, 380], [620, 490], [730, 500], [520, 470], [830, 200], [400, 240]];
const E: [number, number][] = [[0, 1], [1, 2], [2, 3], [0, 4], [1, 5], [2, 5], [2, 6], [3, 6], [4, 5], [5, 6], [4, 7], [5, 7], [5, 8], [6, 8], [6, 9], [7, 8], [8, 9], [7, 10], [4, 10], [7, 11], [8, 12], [11, 12], [10, 13], [13, 11], [3, 14], [6, 14], [0, 15], [4, 15], [10, 15]];
const HOT = new Set([2, 5, 8]);

export function HeroArt() {
  return <div className="ui-hero-art" aria-hidden="true">
    <svg viewBox="0 0 900 600" preserveAspectRatio="xMaxYMid slice" focusable="false">
      <defs>
        <linearGradient id="ha-edge" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7FA6FF" stopOpacity=".55" /><stop offset="1" stopColor="#FF8A80" stopOpacity=".55" /></linearGradient>
        <radialGradient id="ha-halo"><stop offset="0" stopColor="#FF8A80" stopOpacity=".55" /><stop offset="1" stopColor="#FF8A80" stopOpacity="0" /></radialGradient>
      </defs>
      {E.map(([a, b], i) => <line key={i} x1={N[a][0]} y1={N[a][1]} x2={N[b][0]} y2={N[b][1]} stroke={HOT.has(a) || HOT.has(b) ? 'url(#ha-edge)' : 'rgba(160,190,255,.22)'} strokeWidth={HOT.has(a) || HOT.has(b) ? 1.4 : 1} />)}
      {N.map(([x, y], i) => HOT.has(i)
        ? <g key={i}><circle cx={x} cy={y} r="26" fill="url(#ha-halo)" className="ha-pulse" /><circle cx={x} cy={y} r="5" fill="#FF8A80" /></g>
        : <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 4 : 3} fill="#9DB8FF" fillOpacity=".8" />)}
    </svg>
  </div>;
}
