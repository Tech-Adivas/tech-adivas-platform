'use client';
import {useEffect, useRef, useState} from 'react';
import {ArrowRight} from 'lucide-react';

const still = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * "Data rain" that builds things. Thin red streams fall down the hero (a few carry faint 0/1 and hex digits). In a loop,
 * the falling data is collected into a shape, stacked from the bottom up: a robot head, then a bar chart, a rising line
 * and a shield with a tick (automation turns data into insight and growth, securely). When a shape is complete the rain fades and the
 * shape glows; then it crumbles and the next one starts. Phones get the rain alone (a shape would sit behind the headline).
 * Decorative only; under "reduce motion" a still, finished robot head is shown.
 */
export function HeroField() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const ctx = cv.getContext('2d'); if (!ctx) return;
    const CELL = 7, GAP = 9, COLLECT = 330, HOLD = 150, FALL = 70;   // phase lengths in frames (about 5.5 s, 2.5 s, 1.2 s)
    const GLYPHS = '01001101AF3C9E7B2D5', glyph = () => GLYPHS[Math.random() * GLYPHS.length | 0];
    type Drop = {x: number; y: number; v: number; len: number; a: number; txt: string | null};
    type Bolt = {x: number; y: number; ty: number; v: number; cell: number};       // a stream aimed at one cell of the shape
    type Seg = [number, number, number, number];
    let W = 0, H = 0, raf = 0, mx = -1e4, my = -1e4, visible = true, wide = true, cols = 0;
    let drops: Drop[] = [], bolts: Bolt[] = [], order: number[] = [], filled = new Uint8Array(0), fx = new Float32Array(0), fy = new Float32Array(0), fv = new Float32Array(0);
    let shape = 0, phase: 'collect' | 'hold' | 'fall' = 'collect', t = 0, next = 0, rain = 1;

    // The shapes, as thick line segments inside a box centred at (cx, cy) with half-size s.
    const shapes = (cx: number, cy: number, s: number): Seg[][] => {
      // A robot head: antenna, ears, two square eyes and a mouth with teeth.
      const robot: Seg[] = [];
      const poly = (pts: [number, number][], close = true) => { for (let i = 1; i < pts.length; i++) robot.push([cx + pts[i - 1][0] * s, cy + pts[i - 1][1] * s, cx + pts[i][0] * s, cy + pts[i][1] * s]); if (close) robot.push([cx + pts[pts.length - 1][0] * s, cy + pts[pts.length - 1][1] * s, cx + pts[0][0] * s, cy + pts[0][1] * s]); };
      poly([[-.64, -.38], [.64, -.38], [.64, .52], [-.64, .52]]);                       // head
      poly([[0, -.38], [0, -.7]], false); poly([[-.1, -.78], [.1, -.78], [.1, -.62], [-.1, -.62]]);   // antenna and its tip
      poly([[-.64, -.02], [-.8, -.02], [-.8, .3], [-.64, .3]], false); poly([[.64, -.02], [.8, -.02], [.8, .3], [.64, .3]], false);   // ears
      poly([[-.4, -.16], [-.14, -.16], [-.14, .06], [-.4, .06]]); poly([[.14, -.16], [.4, -.16], [.4, .06], [.14, .06]]);   // eyes
      poly([[-.34, .3], [.34, .3]], false); poly([[-.17, .26], [-.17, .4]], false); poly([[0, .26], [0, .4]], false); poly([[.17, .26], [.17, .4]], false);   // mouth with teeth
      const bars: Seg[] = [[cx - s * .9, cy + s * .62, cx + s * .9, cy + s * .62]];
      [.35, .6, .45, .95].forEach((h, i) => { const x = cx - s * .62 + i * s * .42; for (let k = -1; k <= 1; k++) bars.push([x + k * s * .07, cy + s * .55, x + k * s * .07, cy + s * .55 - s * 1.15 * h]); });
      const pts: [number, number][] = [[-.9, .45], [-.45, .15], [-.1, .3], [.3, -.15], [.75, -.55]];
      const line: Seg[] = [[cx - s * .95, cy + s * .62, cx + s * .95, cy + s * .62]];
      for (let i = 1; i < pts.length; i++) line.push([cx + pts[i - 1][0] * s, cy + pts[i - 1][1] * s, cx + pts[i][0] * s, cy + pts[i][1] * s]);
      line.push([cx + .75 * s, cy - .55 * s, cx + .48 * s, cy - .52 * s], [cx + .75 * s, cy - .55 * s, cx + .7 * s, cy - .28 * s]);
      const sh: [number, number][] = [[0, -.7], [.62, -.45], [.55, .15], [0, .7], [-.55, .15], [-.62, -.45], [0, -.7]];
      const shield: Seg[] = [];
      for (let i = 1; i < sh.length; i++) shield.push([cx + sh[i - 1][0] * s, cy + sh[i - 1][1] * s, cx + sh[i][0] * s, cy + sh[i][1] * s]);
      shield.push([cx - s * .26, cy, cx - s * .06, cy + s * .22], [cx - s * .06, cy + s * .22, cx + s * .3, cy - s * .2]);
      return [robot, bars, line, shield];
    };
    // Cells covered by a shape, ordered bottom row first so the shape stacks up like collected data.
    const cellsOf = (segs: Seg[], thick: number) => {
      const set = new Set<number>(), rows = Math.ceil(H / CELL);
      for (const [x1, y1, x2, y2] of segs) {
        const n = Math.max(1, Math.hypot(x2 - x1, y2 - y1) / 2);
        for (let i = 0; i <= n; i++) { const x = x1 + (x2 - x1) * i / n, y = y1 + (y2 - y1) * i / n;
          for (let dy = -thick; dy <= thick; dy += CELL / 2) for (let dx = -thick; dx <= thick; dx += CELL / 2) { if (dx * dx + dy * dy > thick * thick) continue; const c = (x + dx) / CELL | 0, r = (y + dy) / CELL | 0; if (c >= 0 && r >= 0 && c < cols && r < rows) set.add(r * cols + c); } }
      }
      return [...set].sort((a, b) => (b / cols | 0) - (a / cols | 0) || Math.random() - .5);
    };
    const begin = (k: number) => {
      shape = k; phase = 'collect'; t = 0; next = 0; bolts = [];
      if (!wide) { order = []; return; }
      const s = Math.min(W, H) * .3, all = shapes(W * .72, H * .35, s);
      order = cellsOf(all[k % all.length], Math.max(6, s * .065));
      filled = new Uint8Array(cols * Math.ceil(H / CELL)); fx = new Float32Array(order.length); fy = new Float32Array(order.length); fv = new Float32Array(order.length);
    };
    const spawn = (d: Drop, top: boolean) => {
      d.x = (Math.random() * W / GAP | 0) * GAP + GAP / 2; d.y = top ? -Math.random() * H * .5 : Math.random() * H; d.v = 1.6 + Math.random() * 2.6; d.len = 18 + Math.random() * 46;
      d.a = (.25 + Math.random() * .35) * (wide ? 1 : .55);
      d.txt = Math.random() < .14 && (!wide || d.x > W * .48) ? Array.from({length: 4 + (Math.random() * 6 | 0)}, glyph).join('') : null;
    };
    const init = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; wide = W > 980;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); cols = Math.ceil(W / CELL);
      drops = Array.from({length: Math.round(W / GAP * (wide ? 2.6 : 1.4))}, () => { const d: Drop = {x: 0, y: 0, v: 0, len: 0, a: 0, txt: null}; spawn(d, false); return d; });
      begin(shape);
    };
    const cellXY = (i: number): [number, number] => [(i % cols) * CELL, (i / cols | 0) * CELL];

    const frame = () => {
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(8,8,10,.24)'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      t++;
      // Phase changes: collect until every cell is filled (or time runs out), hold and glow, then crumble and start the next shape.
      if (phase === 'collect' && wide && (next >= order.length && !bolts.length || t > COLLECT * 1.4)) { for (let i = 0; i < order.length; i++) filled[order[i]] = 1; phase = 'hold'; t = 0; }
      else if (phase === 'hold' && t > HOLD) { phase = 'fall'; t = 0; for (let i = 0; i < order.length; i++) { const [x, y] = cellXY(order[i]); fx[i] = x; fy[i] = y; fv[i] = -Math.random() * 2; } }
      else if (phase === 'fall' && t > FALL) begin(shape + 1);
      rain += ((phase === 'hold' ? .12 : 1) - rain) * .06;   // the rain fades while the finished shape is on show

      // Ambient rain.
      for (const d of drops) {
        const dx = d.x - mx, dy = d.y - my, push = dx * dx + dy * dy < 9000 ? (dx >= 0 ? 1 : -1) * (9000 - dx * dx - dy * dy) / 9000 * 14 : 0;
        d.y += d.v;
        if (d.txt) {
          if (Math.random() < .04) d.txt = glyph() + d.txt.slice(0, -1);
          ctx.font = '500 12px ui-monospace, Menlo, monospace'; ctx.textAlign = 'center';
          for (let k = 0; k < d.txt.length; k++) { ctx.fillStyle = `rgba(255,${k ? 80 : 130},${k ? 95 : 130},${(k ? .3 : .5) * (1 - k / (d.txt.length + 1)) * rain * (wide ? 1 : .6)})`; ctx.fillText(d.txt[k], Math.round(d.x + push), Math.round(d.y / 13) * 13 + 4 - k * 13); }
        } else {
          const g = ctx.createLinearGradient(0, d.y - d.len, 0, d.y); g.addColorStop(0, 'rgba(255,40,55,0)'); g.addColorStop(1, `rgba(255,55,70,${d.a * rain})`);
          ctx.strokeStyle = g; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(d.x + push, d.y - d.len); ctx.lineTo(d.x + push, d.y); ctx.stroke();
        }
        if (d.y - (d.txt ? d.txt.length * 13 : 0) - d.len > H) spawn(d, true);
      }
      if (!wide) return;

      // Collecting: bright streams are aimed at the next empty cells, bottom row first; each one lands and fills its cell.
      if (phase === 'collect') {
        const per = Math.max(1, Math.ceil(order.length / COLLECT));
        for (let k = 0; k < per && next < order.length; k++, next++) { const [x, y] = cellXY(order[next]); bolts.push({x: x + CELL / 2, y: y - 120 - Math.random() * 260, ty: y, v: 7 + Math.random() * 5, cell: order[next]}); }
        for (let i = bolts.length - 1; i >= 0; i--) {
          const b = bolts[i], y0 = b.y; b.y = Math.min(b.ty, b.y + b.v);
          const g = ctx.createLinearGradient(0, y0 - 40, 0, b.y); g.addColorStop(0, 'rgba(255,90,90,0)'); g.addColorStop(1, 'rgba(255,190,170,.95)');
          ctx.strokeStyle = g; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(b.x, y0 - 40); ctx.lineTo(b.x, b.y); ctx.stroke();
          if (b.y >= b.ty) { filled[b.cell] = 1; bolts.splice(i, 1); }
        }
      }
      // The shape itself: filled cells as small data blocks; a soft pulse once complete; falling blocks while it crumbles.
      ctx.globalCompositeOperation = 'source-over';   // blocks are painted, not added, so they stay brand red instead of washing out to white
      const pulse = phase === 'hold' ? .82 + .18 * Math.sin(t / 9) : .9;
      for (let i = 0; i < order.length; i++) {
        const c = order[i];
        if (phase === 'fall') { fv[i] += .35; fy[i] += fv[i]; const a = Math.max(0, 1 - t / FALL); ctx.fillStyle = `rgba(235,35,52,${a * .85})`; ctx.fillRect(fx[i], fy[i], CELL - 1.5, CELL - 1.5); continue; }
        if (!filled[c]) continue;
        const [x, y] = cellXY(c), hot = (c * 2654435761 >>> 0) % 9 === 0;   // a few blocks are brighter, like live values
        ctx.fillStyle = hot ? `rgba(255,150,140,${pulse})` : `rgba(235,35,52,${pulse})`;
        ctx.fillRect(x, y, CELL - 1.5, CELL - 1.5);
      }
    };
    const loop = () => { if (visible) frame(); raf = requestAnimationFrame(loop); };
    init();
    if (still()) { for (let i = 0; i < order.length; i++) filled[order[i]] = 1; phase = 'hold'; for (let i = 0; i < 60; i++) { t = 0; frame(); } }
    else raf = requestAnimationFrame(loop);
    const host = cv.parentElement!;
    const move = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; };
    const leave = () => { mx = my = -1e4; };
    const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; });
    io.observe(cv); window.addEventListener('resize', init); host.addEventListener('pointermove', move); host.addEventListener('pointerleave', leave);
    return () => { cancelAnimationFrame(raf); io.disconnect(); window.removeEventListener('resize', init); host.removeEventListener('pointermove', move); host.removeEventListener('pointerleave', leave); };
  }, []);
  return <canvas ref={ref} className="sg-field" aria-hidden="true" />;
}

export type Practice = {id: string; name: string; title: string; text: string; services: string[]};

/** The practices as tabs; they turn on their own every few seconds until someone chooses one. */
export function PracticeTabs({items}: {items: Practice[]}) {
  const [cur, setCur] = useState(0), [auto, setAuto] = useState(true), tabs = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => { if (!auto || still()) return; const t = setInterval(() => setCur(c => (c + 1) % items.length), 6000); return () => clearInterval(t); }, [auto, items.length]);
  const pick = (i: number, focus = false) => { setAuto(false); setCur(i); if (focus) tabs.current[i]?.focus(); };
  const p = items[cur];
  return (
    <div className="sg-tabs">
      <div className="sg-tablist" role="tablist" aria-label="Practices">
        {items.map((it, i) => (
          <button key={it.id} ref={el => { tabs.current[i] = el; }} className="sg-tab" role="tab" id={'sg-tab-' + it.id} aria-selected={i === cur} aria-controls="sg-panel" tabIndex={i === cur ? 0 : -1}
            onClick={() => pick(i)} onKeyDown={e => { if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); pick((i + 1) % items.length, true); } if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); pick((i + items.length - 1) % items.length, true); } }}>
            <span className="n">{String(i + 1).padStart(2, '0')}</span><span className="t">{it.name}</span><span className="p"><ArrowRight size={16} aria-hidden="true" /></span>
          </button>))}
      </div>
      <div className="sg-panel" role="tabpanel" id="sg-panel" aria-labelledby={'sg-tab-' + p.id}>
        <div className="sg-fade" key={p.id}><h3>{p.title}</h3><p>{p.text}</p><ul className="sg-svc">{p.services.map(s => <li key={s}>{s}</li>)}</ul></div>
        <a className="sg-btn sg-btn-red sg-fade" key={p.id + '-a'} href={'/services#' + p.id}>Explore the practice <span className="sg-ar"><ArrowRight size={16} aria-hidden="true" /></span></a>
      </div>
    </div>
  );
}

/** Page-wide motion for Signal pages: reveal on scroll, figure count-up, the automation pipeline token, the delivery rail,
 *  the card spotlight and the header turning light over light sections. Reduced motion shows everything in its final state. */
export function SignalEffects() {
  useEffect(() => {
    document.documentElement.classList.add('sg-js');
    const calm = still(), cleanups: (() => void)[] = [];
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return; e.target.classList.add('in'); io.unobserve(e.target);
      const c = e.target.querySelector<HTMLElement>('[data-count]');
      if (c && !calm) { const n = +c.dataset.count!, node = c.firstChild!; let k = 0; const s = setInterval(() => { k++; node.nodeValue = String(Math.round(n * k / 30)); if (k >= 30) clearInterval(s); }, 28); }
    }), {threshold: .15});
    document.querySelectorAll('.sg-rv').forEach(el => { if (calm) el.classList.add('in'); else io.observe(el); });
    document.querySelectorAll('.sg-hero .sg-rv').forEach(el => el.classList.add('in'));
    cleanups.push(() => io.disconnect());

    const nav = document.querySelector('.sg-nav'), lights = Array.from(document.querySelectorAll('.sg-light, main.cp .cp-section, main.contact-page'));
    const rail = document.querySelector<HTMLElement>('.sg-stages'), railBar = rail?.querySelector<HTMLElement>('.sg-rail i'), stages = rail ? Array.from(rail.querySelectorAll('.sg-stage')) : [];
    const pending = () => Array.from(document.querySelectorAll('.sg-rv:not(.in)'));
    const onScroll = () => {
      // anything already scrolled past (fast scrolling, jumping to a link) is shown straight away
      for (const el of pending()) if (el.getBoundingClientRect().top < innerHeight * .92) { el.classList.add('in'); io.unobserve(el); }
      nav?.classList.toggle('on-light', lights.some(l => { const r = l.getBoundingClientRect(); return r.top < 48 && r.bottom > 48; }));
      if (rail && railBar) { const r = rail.getBoundingClientRect(), p = calm ? 1 : Math.min(1, Math.max(0, (innerHeight * .75 - r.top) / (r.height + innerHeight * .2))); railBar.style.setProperty('--p', p * 100 + '%'); stages.forEach((s, i) => s.classList.toggle('on', p > i / 4 + .02)); }
    };
    onScroll(); window.addEventListener('scroll', onScroll, {passive: true}); cleanups.push(() => window.removeEventListener('scroll', onScroll));

    document.querySelectorAll<HTMLElement>('.sg-card').forEach(c => { const m = (e: PointerEvent) => { const r = c.getBoundingClientRect(); c.style.setProperty('--x', e.clientX - r.left + 'px'); c.style.setProperty('--y', e.clientY - r.top + 'px'); }; c.addEventListener('pointermove', m); cleanups.push(() => c.removeEventListener('pointermove', m)); });

    const flow = document.querySelector<HTMLElement>('.sg-flow');
    if (flow) {
      const line = flow.querySelector<HTMLElement>('.sg-flow-line')!, steps = Array.from(flow.querySelectorAll('.sg-step'));
      const set = (v: number) => { line.style.setProperty('--t', v * 100 + '%'); steps.forEach((s, i) => s.classList.toggle('on', v >= i / 4 - .001)); };
      if (calm) set(1); else {
        let t = 0, last = 0, seen = false, raf = 0; const fo = new IntersectionObserver(e => { seen = e[0].isIntersecting; }, {threshold: .3}); fo.observe(flow);
        const tick = (ts: number) => { const dt = Math.min(50, ts - last); last = ts; if (seen) { t += dt / 7000; if (t > 1.18) t = 0; } set(Math.min(1, t)); raf = requestAnimationFrame(tick); };
        raf = requestAnimationFrame(tick); cleanups.push(() => { cancelAnimationFrame(raf); fo.disconnect(); });
      }
    }
    return () => cleanups.forEach(f => f());
  }, []);
  return null;
}
