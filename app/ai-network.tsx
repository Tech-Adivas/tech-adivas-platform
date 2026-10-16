'use client';
import {useEffect, useRef} from 'react';

/* Tech Adivas AI Intelligence Network: a lightweight SVG graph. The server-rendered SVG is already the complete static
   picture (no JS needed). CSS adds the pulse/flow animation; a small pointer handler adds a parallax tilt and lights up
   the nearest node. Everything motion-related is disabled under prefers-reduced-motion, and animation pauses off-screen. */
const SIZE = 520, C = SIZE / 2;
const LABELS = ['Cloud', 'Data', 'AI', 'Security', 'Web', 'Mobile', 'DevOps', 'Analytics'];
// Deterministic layout (identical on server and client): an inner ring of 8 labelled hubs and an outer ring of 14 satellites.
const hubs = LABELS.map((label, i) => {const a = (i / 8) * Math.PI * 2 - Math.PI / 2; return {label, x: C + Math.cos(a) * 118, y: C + Math.sin(a) * 118, r: 7};});
const sats = Array.from({length: 14}, (_, i) => {const a = (i / 14) * Math.PI * 2 + 0.22, d = 196 + (i % 3) * 14; return {x: C + Math.cos(a) * d, y: C + Math.sin(a) * d, r: 3 + (i % 3)};});
const r1 = (n: number) => Math.round(n * 10) / 10;
const edges: {x1: number; y1: number; x2: number; y2: number; k: string}[] = [];
hubs.forEach((h, i) => {
  edges.push({k: `c${i}`, x1: C, y1: C, x2: h.x, y2: h.y});
  const n = hubs[(i + 1) % hubs.length]; edges.push({k: `r${i}`, x1: h.x, y1: h.y, x2: n.x, y2: n.y});
});
sats.forEach((s, i) => {
  let best = 0, bd = Infinity; hubs.forEach((h, j) => {const d = (h.x - s.x) ** 2 + (h.y - s.y) ** 2; if (d < bd) {bd = d; best = j;}});
  edges.push({k: `s${i}`, x1: hubs[best].x, y1: hubs[best].y, x2: s.x, y2: s.y});
});

export function AiNetwork() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current; if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    let raf = 0, active: Element | null = null;
    const io = new IntersectionObserver(([e]) => el.classList.toggle('is-paused', !e.isIntersecting), {threshold: 0.05});
    io.observe(el);
    const move = (ev: PointerEvent) => {
      if (reduce.matches || !fine.matches) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const b = el.getBoundingClientRect(), x = (ev.clientX - b.left) / b.width, y = (ev.clientY - b.top) / b.height;
        el.style.setProperty('--px', String(Math.max(-1, Math.min(1, (x - 0.5) * 2))));
        el.style.setProperty('--py', String(Math.max(-1, Math.min(1, (y - 0.5) * 2))));
        let near: Element | null = null, nd = 0.02;                         // highlight only a node genuinely close to the pointer
        el.querySelectorAll<SVGGElement>('[data-hub]').forEach(g => {
          const d = ((+g.dataset.x! / SIZE) - x) ** 2 + ((+g.dataset.y! / SIZE) - y) ** 2; if (d < nd) {nd = d; near = g;}
        });
        if (near !== active) {active?.classList.remove('on'); (near as Element | null)?.classList.add('on'); active = near;}
      });
    };
    const leave = () => {cancelAnimationFrame(raf); el.style.setProperty('--px', '0'); el.style.setProperty('--py', '0'); active?.classList.remove('on'); active = null;};
    el.addEventListener('pointermove', move); el.addEventListener('pointerleave', leave);
    return () => {el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); io.disconnect(); cancelAnimationFrame(raf);};
  }, []);

  return (
    <div className="ai-net" ref={root} role="img" aria-label="Illustration of a connected intelligence network linking cloud, data, AI, security, web, mobile, DevOps and analytics">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} width={SIZE} height={SIZE} aria-hidden="true" focusable="false">
        <defs>
          <radialGradient id="ain-core" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#ff4a40" stopOpacity=".95" /><stop offset="1" stopColor="#da0202" stopOpacity="0" /></radialGradient>
          <radialGradient id="ain-glow" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#da0202" stopOpacity=".28" /><stop offset="1" stopColor="#da0202" stopOpacity="0" /></radialGradient>
        </defs>
        <circle cx={C} cy={C} r={250} fill="url(#ain-glow)" />
        <g className="ain-ring"><circle cx={C} cy={C} r={118} fill="none" stroke="#fff" strokeOpacity=".08" /><circle cx={C} cy={C} r={206} fill="none" stroke="#fff" strokeOpacity=".06" strokeDasharray="2 7" /></g>
        <g className="ain-layer ain-l1">
          {edges.map(e => <line key={e.k} className={e.k[0] === 'c' ? 'ain-edge ain-flow' : 'ain-edge'} x1={r1(e.x1)} y1={r1(e.y1)} x2={r1(e.x2)} y2={r1(e.y2)} />)}
        </g>
        <g className="ain-layer ain-l2">
          {sats.map((s, i) => <circle key={i} className="ain-sat" style={{animationDelay: `${(i % 7) * 0.45}s`}} cx={r1(s.x)} cy={r1(s.y)} r={s.r} />)}
          {hubs.map((h, i) => (
            <g key={h.label} className="ain-hub" data-hub data-x={r1(h.x)} data-y={r1(h.y)} style={{animationDelay: `${i * 0.35}s`}}>
              <circle className="ain-halo" cx={r1(h.x)} cy={r1(h.y)} r={17} />
              <circle className="ain-dot" cx={r1(h.x)} cy={r1(h.y)} r={h.r} />
              <text x={r1(h.x)} y={r1(h.y + (h.y > C ? 30 : -22))} textAnchor="middle">{h.label}</text>
            </g>
          ))}
        </g>
        <g className="ain-layer ain-l3">
          <circle className="ain-pulse" cx={C} cy={C} r={34} fill="none" stroke="#ff6f68" strokeWidth="1.5" />
          <circle cx={C} cy={C} r={46} fill="url(#ain-core)" />
          <circle cx={C} cy={C} r={26} fill="#da0202" stroke="#fff" strokeOpacity=".85" strokeWidth="1.5" />
          <text x={C} y={C + 6} textAnchor="middle" className="ain-core-t">AI</text>
        </g>
      </svg>
    </div>
  );
}
