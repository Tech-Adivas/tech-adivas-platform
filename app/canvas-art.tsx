/* Release 78 "Canvas" hero artwork: a layered 3D-looking ribbon wreath with orbiting glass chips, as two decorative inline SVGs (aria-hidden):
   Wreath = ribbons and the far chips (behind the project card), WreathFront = the near chips (in front of it). No images, no scripts, about 9 KB in all.
   Colours come from CSS variables (--cv-*) so the same markup is pastel ribbons in the light theme and neon aurora ribbons with star specks in the dark theme.
   Glows and the dot pattern are CSS (school-canvas.css). Motion is a slow CSS drift, off for prefers-reduced-motion. docs/adivas/45-CANVAS-THEME.md */

const r1 = (n: number) => Math.round(n * 10) / 10;
const C = 260;
/** An arc of a circle centred on (260,260); angles in degrees clockwise from the right-hand side. */
function arc(R: number, a0: number, a1: number) {
  const p = (a: number) => [r1(C + R * Math.cos((a * Math.PI) / 180)), r1(C + R * Math.sin((a * Math.PI) / 180))];
  const [x0, y0] = p(a0), [x1, y1] = p(a1), large = (a1 - a0 + 360) % 360 > 180 ? 1 : 0;
  return `M${x0} ${y0}A${R} ${R} 0 ${large} 1 ${x1} ${y1}`;
}

/** Colour slots: 1 blue, 2 coral (magenta in dark), 3 mint (cyan in dark), 4 violet. Each ribbon runs ~98 degrees and overlaps the next by 8. */
const OUTER = [{g: 1, a0: 200, a1: 298}, {g: 2, a0: 290, a1: 28}, {g: 3, a0: 20, a1: 118}, {g: 4, a0: 110, a1: 208}];
const INNER = [{g: 4, a0: 214, a1: 292}, {g: 3, a0: 308, a1: 22}, {g: 1, a0: 38, a1: 112}, {g: 2, a0: 128, a1: 200}];

function Ribbon({g, a0, a1, R = 200, w = 56}: {g: number; a0: number; a1: number; R?: number; w?: number}) {
  return <g>
    <path d={arc(R, a0, a1)} className="cv-sh" strokeWidth={w} transform="translate(0 12)" filter="url(#cv-bl)" />
    <path d={arc(R, a0, a1)} fill="none" stroke={`url(#cv-g${g})`} strokeWidth={w} strokeLinecap="round" />
    <path d={arc(R - w * 0.27, a0 + 4, a1 - 4)} className="cv-in" strokeWidth={w * 0.2} />
    <path d={arc(R + w * 0.25, a0 + 9, a1 - 12)} className="cv-hl" strokeWidth={w * 0.13} />
    <path d={arc(R + w / 2, a0 + 3, a1 - 3)} className="cv-edge" />
    <path d={arc(R - w / 2, a0 + 3, a1 - 3)} className="cv-edge" />
  </g>;
}

/** A glass chip with a glyph, at (x,y) with half-size h. `f` picks the float animation (1 to 3). */
function Chip({x, y, h, f, g, children}: {x: number; y: number; h: number; f: 1 | 2 | 3; g: 1 | 2 | 3 | 4; children: React.ReactNode}) {
  const s = h / 24;
  return <g transform={`translate(${x} ${y})`}><g className={'cv-chip cv-f' + f}>
    <rect className="cv-chip-sh" x={-h + 3} y={-h + 9} width={h * 2} height={h * 2} rx={h * 0.42} filter="url(#cv-bl)" />
    <rect className="cv-chip-bg" x={-h} y={-h} width={h * 2} height={h * 2} rx={h * 0.42} />
    <path className="cv-chip-gl" d={`M${-h + 8} ${-h + 4}H${h - 10}`} />
    <g className={'cv-gl g' + g} transform={`scale(${r1(s)})`}>{children}</g>
  </g></g>;
}

const gStar = 'M0-11 3.2-3.2 11 0 3.2 3.2 0 11-3.2 3.2-11 0-3.2-3.2z';
const Compass = () => <><circle r="12" /><path className="fl" d="M6-6 2 2-6 6-2-2z" /></>;
const Code = () => <path d="M-5-8-13 0-5 8M5-8 13 0 5 8M2-10-2 10" />;
const Chart = () => <><rect className="fl" x="-11" y="1" width="6" height="10" rx="1.5" /><rect className="fl" x="-3" y="-5" width="6" height="16" rx="1.5" /><rect className="fl" x="5" y="-11" width="6" height="22" rx="1.5" /></>;
const Cloud = () => <path className="fl" d="M-8 8a6 6 0 0 1 .4-12A9 9 0 0 1 9-3a5.5 5.5 0 0 1-1 11z" />;
const Spark = () => <path className="fl" d={gStar} />;

/** The ribbon wreath and the far orbit chips. */
export function Wreath() {
  return (
    <svg className="cv-wreath-art" viewBox="0 0 520 520" aria-hidden="true" focusable="false">
      <defs>
        {[1, 2, 3, 4].map(g => <linearGradient key={g} id={`cv-g${g}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" style={{stopColor: `var(--cv-r${g}-hi)`}} /><stop offset="1" style={{stopColor: `var(--cv-r${g})`}} /></linearGradient>)}
        <filter id="cv-bl" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7" /></filter>
      </defs>
      <circle className="cv-orbit" cx={C} cy={C} r="238" />
      <g className="cv-ring">
        {INNER.map(s => <g key={'i' + s.g} opacity=".78"><Ribbon g={s.g} a0={s.a0} a1={s.a1} R={136} w={22} /></g>)}
        {OUTER.map(s => <Ribbon key={'o' + s.g} g={s.g} a0={s.a0} a1={s.a1} />)}
        <path d={arc(200, 200, 214)} fill="none" stroke="url(#cv-g1)" strokeWidth="56" strokeLinecap="round" />
        <path d={arc(200, 202, 212)} className="cv-hl" strokeWidth="7" />
      </g>
      <g className="cv-stars"><path className="cv-star" d="M70 58l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" /><path className="cv-star" d="M452 214l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6z" /><path className="cv-star" d="M410 470l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" /><circle className="cv-star" cx="40" cy="300" r="2" /><circle className="cv-star" cx="494" cy="150" r="2.2" /><circle className="cv-star" cx="180" cy="20" r="1.8" /><circle className="cv-star" cx="330" cy="500" r="2" /><circle className="cv-star" cx="120" cy="486" r="1.6" /></g>
      <Chip x={440} y={108} h={27} f={2} g={4}><Code /></Chip>
      <Chip x={482} y={346} h={25} f={3} g={3}><Chart /></Chip>
      <Chip x={296} y={494} h={20} f={1} g={2}><Spark /></Chip>
      <circle className="cv-bead b2" cx="40" cy="208" r="7" /><circle className="cv-bead b3" cx="482" cy="452" r="5" /><circle className="cv-bead b4" cx="212" cy="30" r="4" />
    </svg>
  );
}

/** The near chips, drawn over the project card's edge. */
export function WreathFront() {
  return (
    <svg className="cv-wreath-art cv-front" viewBox="0 0 520 520" aria-hidden="true" focusable="false">
      <Chip x={72} y={122} h={34} f={1} g={1}><Compass /></Chip>
      <Chip x={104} y={432} h={30} f={2} g={1}><Cloud /></Chip>
      <Chip x={428} y={454} h={15} f={3} g={4}><Spark /></Chip>
    </svg>
  );
}
