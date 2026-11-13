/**
 * Full-width hero backdrop for an AI school: a layered neural mesh (nodes joined by faint lines, a few carrying moving data pulses), concentric
 * "model core" rings behind the programme card, fine circuit traces and drifting particles. Generated from fixed numbers so server and client
 * render the same markup. Decorative only: no text, hidden from assistive technology, calm under reduced motion, and faded out on the left
 * so the headline keeps a clean background.
 * Motion idea ("one inference pass"): every 8 s a wave of activation leaves the glowing core hub and lights the nodes and links in order of distance, while attention arcs draw
 * between far-apart nodes and satellites orbit the model rings.
 */
const W = 1440, H = 720;
const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const NODES = Array.from({length: 46}, (_, i) => ({x: Math.round(300 + rnd(i + 1) * 1160), y: Math.round(20 + rnd(i + 91) * 680), r: 1.6 + rnd(i + 7) * 2.6, k: i}));
const LINKS: [number, number][] = [];
NODES.forEach((a, i) => NODES.forEach((b, j) => { if (j > i && Math.hypot(a.x - b.x, a.y - b.y) < 190 && LINKS.length < 120) LINKS.push([i, j]); }));
const CX = 1090, CY = 360, CYCLE = 8;
const wave = (x: number, y: number) => (Math.hypot(x - CX, y - CY) / 900 * 4.2).toFixed(2);
const ARCS = [[3, 30], [8, 21], [12, 40], [17, 5], [26, 44], [33, 10]].map(([a, b]) => [NODES[a], NODES[b]]);
const ORBITS = [[120, 14, 0], [200, 22, 1], [280, 34, 2], [360, 48, 3]];
const PULSES = LINKS.filter((_, i) => i % 9 === 0).slice(0, 9);
const TRACES = ['M760 700 H900 L940 660 H1100 L1140 700 H1440', 'M1440 80 H1290 L1250 120 H1120', 'M980 20 V70 L1020 110 H1200', 'M820 580 H700 L660 620 H520'];
export function HeroBackdrop() {
  return <svg className="hb" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMaxYMid slice" aria-hidden="true" focusable="false">
    <defs>
      <radialGradient id="hb-core" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#ff4fa3" stopOpacity=".42" /><stop offset=".55" stopColor="#7a3cff" stopOpacity=".16" /><stop offset="1" stopColor="#7a3cff" stopOpacity="0" /></radialGradient>
      <linearGradient id="hb-fade" x1="0" x2="1"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".38" stopColor="#fff" stopOpacity=".55" /><stop offset=".7" stopColor="#fff" stopOpacity="1" /></linearGradient>
      <mask id="hb-mask"><rect width={W} height={H} fill="url(#hb-fade)" /></mask>
    </defs>
    <g mask="url(#hb-mask)">
      <circle className="hb-glow" cx={CX} cy={CY} r="330" fill="url(#hb-core)" />
      {ORBITS.map(([r, t, i]) => <g key={r} className="hb-orbit" style={{animationDuration: `${t}s`, animationDirection: i % 2 ? 'reverse' : 'normal'}}>
        <circle className={i % 2 ? 'hb-ring hb-ring--b' : 'hb-ring'} cx={CX} cy={CY} r={r} />
        <circle className="hb-sat" cx={CX + r} cy={CY} r={3.2 - i * 0.4} /><circle className="hb-sat hb-sat--b" cx={CX - r * 0.7} cy={CY + r * 0.71} r="2" />
      </g>)}
      <circle className="hb-hub" cx={CX} cy={CY} r="9" /><circle className="hb-hub-ring" cx={CX} cy={CY} r="9" />
      {TRACES.map((d, i) => <path key={i} className="hb-trace" d={d} />)}
      {ARCS.map(([a, b], i) => <path key={'a' + i} className="hb-arc" style={{animationDelay: `${i * 1.3}s`}} d={`M${a.x} ${a.y} Q${(a.x + b.x) / 2} ${Math.min(a.y, b.y) - 110} ${b.x} ${b.y}`} />)}
      {LINKS.map(([a, b], i) => <line key={i} className="hb-link" style={{animationDelay: `${wave((NODES[a].x + NODES[b].x) / 2, (NODES[a].y + NODES[b].y) / 2)}s`}} x1={NODES[a].x} y1={NODES[a].y} x2={NODES[b].x} y2={NODES[b].y} />)}
      {PULSES.map(([a, b], i) => <line key={'p' + i} className="hb-pulse" style={{animationDelay: `${(i * 0.7).toFixed(1)}s`}} x1={NODES[a].x} y1={NODES[a].y} x2={NODES[b].x} y2={NODES[b].y} />)}
      {NODES.map(n => <circle key={n.k} className={n.k % 5 === 0 ? 'hb-node hb-node--hot' : 'hb-node'} style={{animationDelay: `${wave(n.x, n.y)}s`}} cx={n.x} cy={n.y} r={n.r} />)}
    </g>
  </svg>;
}
