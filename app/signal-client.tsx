'use client';
import {useEffect, useRef, useState} from 'react';
import {ArrowRight} from 'lucide-react';

const still = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Red light threads that drift together into the ADIVAS "A" and part around the pointer. Decorative only. */
export function HeroField() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const ctx = cv.getContext('2d'); if (!ctx) return;
    let W = 0, H = 0, raf = 0, time = 0, mx = -1e4, my = -1e4, visible = true;
    type P = {t: number; x: number; y: number; vx: number; vy: number; ph: number};
    let pts: P[] = [];
    const aPath = (t: number): [number, number] => {
      const wide = W > 980, cx = W * (wide ? .74 : .5), cy = H * (wide ? .5 : .3), s = Math.min(W, H) * (wide ? .36 : .4), seg = t * 3;
      if (seg < 1) return [cx - s * .55 + s * .55 * seg, cy + s * .6 - s * 1.2 * seg];
      if (seg < 2) { const u = seg - 1; return [cx + s * .55 * u, cy - s * .6 + s * 1.2 * u]; }
      const u = seg - 2; return [cx - s * .3 + s * .6 * u, cy + s * .12];
    };
    const init = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = W > 980 ? 620 : 300;
      pts = Array.from({length: n}, (_, i) => { const t = i / n, [qx, qy] = aPath(t); return {t, x: qx + (Math.random() - .5) * 300, y: qy + (Math.random() - .5) * 300, vx: 0, vy: 0, ph: Math.random() * 6.28}; });
    };
    const frame = () => {
      time += .006;
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(8,8,10,.16)'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'lighter';
      for (const p of pts) {
        const [tx, ty] = aPath((p.t + time * .02) % 1);
        let ax = (tx + Math.sin(time * 2 + p.ph) * 10 - p.x) * .012, ay = (ty + Math.cos(time * 1.7 + p.ph) * 10 - p.y) * .012;
        const dx = p.x - mx, dy = p.y - my, d2 = dx * dx + dy * dy;
        if (d2 < 16000) { const f = (16000 - d2) / 16000 * 2.2, d = Math.sqrt(d2 + 1); ax += dx / d * f; ay += dy / d * f; }
        p.vx = (p.vx + ax) * .9; p.vy = (p.vy + ay) * .9;
        if (Math.random() < .003) { const [qx, qy] = aPath(Math.random()); p.x = qx + (Math.random() - .5) * 160; p.y = qy + (Math.random() - .5) * 160; p.vx = p.vy = 0; }
        const v = Math.hypot(p.vx, p.vy); if (v > 3.2) { p.vx *= 3.2 / v; p.vy *= 3.2 / v; }
        const ox = p.x, oy = p.y; p.x += p.vx; p.y += p.vy;
        const sp = Math.min(1, v / 3);
        ctx.strokeStyle = `rgba(255,${40 + sp * 110 | 0},${55 + sp * 50 | 0},${.55 + sp * .45})`; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(p.x, p.y); ctx.stroke();
      }
    };
    const loop = () => { if (visible) frame(); raf = requestAnimationFrame(loop); };
    init();
    if (still()) { for (let i = 0; i < 240; i++) frame(); } else raf = requestAnimationFrame(loop);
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
