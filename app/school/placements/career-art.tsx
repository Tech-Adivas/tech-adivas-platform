/* Careers hero graphic: a profile card with skill bars and a verified badge, ringed by ribbons, with floating resume, chart, microphone and code chips.
   Decorative inline SVG (aria-hidden), about 4 KB, no text, no filters. Colours are the Canvas ribbon variables (--cv-*) so it follows the light and dark themes. */
const r1 = (n: number) => Math.round(n * 10) / 10;
const arc = (R: number, a0: number, a1: number) => {
  const p = (a: number) => [r1(240 + R * Math.cos((a * Math.PI) / 180)), r1(200 + R * Math.sin((a * Math.PI) / 180))];
  const [x0, y0] = p(a0), [x1, y1] = p(a1);
  return `M${x0} ${y0}A${R} ${R} 0 ${(a1 - a0 + 360) % 360 > 180 ? 1 : 0} 1 ${x1} ${y1}`;
};

export function CareerArt() {
  return (
    <div className="cr-art-wrap"><svg className="cr-hero-art" viewBox="0 0 480 400" aria-hidden="true" focusable="false">
      <defs>{[1, 2, 3, 4].map(g => <linearGradient key={g} id={`cr-g${g}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" style={{stopColor: `var(--cv-r${g}-hi)`}} /><stop offset="1" style={{stopColor: `var(--cv-r${g})`}} /></linearGradient>)}</defs>
      <circle className="cv-orbit" cx="240" cy="200" r="186" />
      <g className="cr-ribbons">
        {[[1, 196, 282], [2, 288, 14], [3, 22, 108], [4, 116, 190]].map(([g, a0, a1]) => <g key={g}>
          <path d={arc(160, a0, a1)} className="cv-sh" strokeWidth="38" transform="translate(0 9)" />
          <path d={arc(160, a0, a1)} fill="none" stroke={`url(#cr-g${g})`} strokeWidth="38" strokeLinecap="round" />
          <path d={arc(169, a0 + 8, a1 - 10)} className="cv-hl" strokeWidth="5" />
          <path d={arc(179, a0 + 3, a1 - 3)} className="cv-edge" />
        </g>)}
      </g>
      <g className="cv-chip cv-f2">
        <rect className="cv-chip-sh" x="116" y="106" width="248" height="196" rx="24" />
        <rect className="cv-chip-bg" x="112" y="96" width="248" height="196" rx="24" />
        <path className="cv-chip-gl" d="M128 100H330" />
        <circle className="cr-a1" cx="154" cy="146" r="22" />
        <rect className="cr-ln" x="190" y="130" width="112" height="9" rx="4.5" /><rect className="cr-ln2" x="190" y="150" width="76" height="8" rx="4" />
        {[[200, 'cr-a2', 190], [222, 'cr-a3', 150], [244, 'cr-a4', 214]].map(([y, c, w]) => <g key={y}><rect className="cr-track-bg" x="132" y={y} width="208" height="10" rx="5" /><rect className={String(c)} x="132" y={y} width={w} height="10" rx="5" /></g>)}
        <rect className="cr-ln2" x="132" y="266" width="64" height="8" rx="4" opacity=".7" />
        <circle className="cr-badge" cx="350" cy="106" r="22" /><path className="cr-tick" d="m340 106 7 7 12-14" />
      </g>
      <g className="cv-chip cv-f1"><g transform="translate(46 54) rotate(-8)">
        <rect className="cv-chip-sh" x="3" y="9" width="64" height="82" rx="10" /><rect className="cv-chip-bg" width="64" height="82" rx="10" />
        <circle className="cr-a1" cx="22" cy="22" r="8" /><rect className="cr-ln" x="12" y="40" width="40" height="6" rx="3" /><rect className="cr-ln2" x="12" y="52" width="32" height="6" rx="3" /><rect className="cr-ln2" x="12" y="64" width="38" height="6" rx="3" />
      </g></g>
      <g transform="translate(392 70)"><g className="cv-chip cv-f3">
        <rect className="cv-chip-sh" x="3" y="9" width="62" height="62" rx="16" /><rect className="cv-chip-bg" width="62" height="62" rx="16" />
        <rect className="cr-a3" x="14" y="34" width="9" height="16" rx="2.5" /><rect className="cr-a2" x="27" y="24" width="9" height="26" rx="2.5" /><rect className="cr-a1" x="40" y="14" width="9" height="36" rx="2.5" />
      </g></g>
      <g transform="translate(396 308)"><g className="cv-chip cv-f1">
        <rect className="cv-chip-sh" x="3" y="9" width="58" height="58" rx="16" /><rect className="cv-chip-bg" width="58" height="58" rx="16" />
        <rect className="cr-a2" x="23" y="12" width="14" height="24" rx="7" /><path className="cr-st" d="M17 31a13 13 0 0 0 26 0M30 44v6" />
      </g></g>
      <g transform="translate(54 292)"><g className="cv-chip cv-f2">
        <rect className="cv-chip-sh" x="3" y="9" width="60" height="60" rx="16" /><rect className="cv-chip-bg" width="60" height="60" rx="16" />
        <path className="cr-st cr-st4" d="m24 20-10 10 10 10m14-20 10 10-10 10" />
      </g></g>
      <path className="cr-star" d="M232 356l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" /><circle className="cv-bead b2" cx="30" cy="190" r="6" /><circle className="cv-bead b3" cx="452" cy="206" r="5" />
    </svg></div>
  );
}
