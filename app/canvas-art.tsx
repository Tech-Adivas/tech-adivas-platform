/* Release 77 "Canvas" artwork: two lightweight inline SVGs, both decorative (aria-hidden). No images, no filters, no scripts. Colours come from CSS variables
   (--cv-*) so the same markup is the pastel ribbon wreath in the light theme and the neon one in the dark theme. Total markup is about 7 KB.
   docs/adivas/45-CANVAS-THEME.md */

const r1 = (n: number) => Math.round(n * 10) / 10;
/** An arc of a circle centred on (200,200), angles in degrees clockwise from the right-hand side. */
function arc(R: number, a0: number, a1: number) {
  const p = (a: number) => [r1(200 + R * Math.cos((a * Math.PI) / 180)), r1(200 + R * Math.sin((a * Math.PI) / 180))];
  const [x0, y0] = p(a0), [x1, y1] = p(a1), large = (a1 - a0 + 360) % 360 > 180 ? 1 : 0;
  return `M${x0} ${y0}A${R} ${R} 0 ${large} 1 ${x1} ${y1}`;
}

/** Colour slots: 1 blue, 2 coral (magenta in dark), 3 mint (cyan in dark), 4 violet. */
const OUTER = [{g: 1, a0: 196, a1: 284}, {g: 2, a0: 290, a1: 20}, {g: 3, a0: 26, a1: 112}, {g: 4, a0: 118, a1: 190}];
const INNER = [{g: 4, a0: 220, a1: 300}, {g: 3, a0: 310, a1: 30}, {g: 1, a0: 40, a1: 130}, {g: 2, a0: 140, a1: 210}];

/** A circular wreath of thick rounded ribbons, with a soft shadow and a highlight on each to read as raised. The hero card sits in the middle. */
export function Wreath() {
  return (
    <svg className="cv-wreath-art" viewBox="0 0 400 400" aria-hidden="true" focusable="false">
      <defs>
        {[1, 2, 3, 4].map(g => <linearGradient key={g} id={`cv-g${g}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" style={{stopColor: `var(--cv-r${g}-hi)`}} /><stop offset="1" style={{stopColor: `var(--cv-r${g})`}} /></linearGradient>)}
      </defs>
      <g className="cv-drift">
        {INNER.map(s => <path key={'i' + s.g} d={arc(112, s.a0, s.a1)} fill="none" stroke={`url(#cv-g${s.g})`} strokeWidth="20" strokeLinecap="round" opacity=".55" />)}
        {OUTER.map(s => <g key={'o' + s.g}>
          <path d={arc(158, s.a0, s.a1)} fill="none" stroke="var(--cv-shade)" strokeWidth="46" strokeLinecap="round" opacity=".22" transform="translate(0 7)" />
          <path d={arc(158, s.a0, s.a1)} fill="none" stroke={`url(#cv-g${s.g})`} strokeWidth="46" strokeLinecap="round" />
          <path d={arc(167, s.a0 + 6, s.a1 - 8)} fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity=".38" />
        </g>)}
        <circle cx="60" cy="86" r="7" fill="var(--cv-r2)" opacity=".9" />
        <circle cx="348" cy="318" r="9" fill="var(--cv-r3)" opacity=".9" />
        <circle cx="352" cy="92" r="5" fill="var(--cv-r4)" opacity=".9" />
        <path d="M44 300l6 14 14 6-14 6-6 14-6-14-14-6 14-6z" fill="var(--cv-spark)" />
      </g>
    </svg>
  );
}

/** Five rounded bars of rising height with a lighter side face, for the "next step" band. */
export function Bars() {
  const bars = [{x: 14, h: 70, g: 1}, {x: 74, h: 112, g: 4}, {x: 134, h: 92, g: 2}, {x: 194, h: 146, g: 3}, {x: 254, h: 176, g: 1}];
  return (
    <svg className="cv-bars-art" viewBox="0 0 320 196" aria-hidden="true" focusable="false">
      {bars.map(b => <g key={b.x}>
        <rect x={b.x + 6} y={190 - b.h + 6} width="44" height={b.h} rx="22" fill="var(--cv-shade)" opacity=".2" />
        <rect x={b.x} y={190 - b.h} width="44" height={b.h} rx="22" fill={`url(#cv-b${b.g})`} />
        <rect x={b.x + 8} y={190 - b.h + 10} width="7" height={Math.max(14, b.h - 34)} rx="3.5" fill="#fff" opacity=".4" />
      </g>)}
      <defs>
        {[1, 2, 3, 4].map(g => <linearGradient key={g} id={`cv-b${g}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" style={{stopColor: `var(--cv-r${g}-hi)`}} /><stop offset="1" style={{stopColor: `var(--cv-r${g})`}} /></linearGradient>)}
      </defs>
    </svg>
  );
}
