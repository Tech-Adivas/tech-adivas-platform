'use client';
import {useEffect, useRef, useState} from 'react';
import {ArrowUpRight} from 'lucide-react';

type Area = {id: string; label: string; builds: string; href: string; courses: number};
const TONES = ['#ff6b6b', '#f4b6b6', '#ffffff', '#d9dce2', '#ff9a8a', '#c3c7d0', '#ffd0c8', '#e9a0a0', '#b9bec9'];

/**
 * The homepage hero: a restrained "skill field". Each skill area is a small cluster of nodes; pointing at or focusing its chip lights the cluster and says what
 * a learner builds there. Everything is real taxonomy data. The canvas is decorative and only drawn while visible; with reduced motion it is drawn once and still.
 */
export function SkillField({areas, headline}: {areas: Area[]; headline: React.ReactNode}) {
  const canvas = useRef<HTMLCanvasElement>(null), box = useRef<HTMLElement>(null), active = useRef<string | null>(null), [probe, setProbe] = useState<Area | null>(null);
  useEffect(() => {
    const cv = canvas.current!, ctx = cv.getContext('2d'); if (!ctx) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    type N = {a: number; x: number; y: number; z: number; p: number; px: number; py: number};
    let nodes: N[] = [], W = 0, H = 0, mx = 0.5, my = 0.5, running = false, raf = 0, seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const build = () => {
      seed = 7; nodes = []; const per = W < 700 ? 5 : 8, cols = W < 700 ? 3 : 4;
      areas.forEach((_, k) => {
        const col = k % cols, row = Math.floor(k / cols), rows = Math.ceil(areas.length / cols);
        const left = W < 700 ? 0.04 : 0.52, span = W < 700 ? 0.92 : 0.44;
        const cx = W * (left + span * (col + 0.5 + (row % 2 ? 0.25 : -0.1)) / cols), cy = H * (0.18 + 0.64 * (row + 0.5) / rows);
        for (let i = 0; i < per; i++) nodes.push({a: k, x: cx + (rnd() - 0.5) * W * (W < 700 ? 0.2 : 0.1), y: cy + (rnd() - 0.5) * H * 0.16, z: 0.5 + rnd(), p: rnd() * 6.28, px: 0, py: 0});
      });
    };
    const draw = (t = 0) => {
      ctx.clearRect(0, 0, W, H); const act = active.current ? areas.findIndex(a => a.id === active.current) : -1, ox = (mx - 0.5) * 16, oy = (my - 0.5) * 12;
      for (const n of nodes) { n.px = n.x + (reduce ? 0 : Math.sin(t / 2600 + n.p) * 3 + ox * n.z); n.py = n.y + (reduce ? 0 : Math.cos(t / 3100 + n.p) * 3 + oy * n.z); }
      ctx.lineWidth = 1;
      for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i], b = nodes[j]; if (a.a !== b.a) continue; const d = Math.hypot(a.px - b.px, a.py - b.py); if (d > 120) continue;
        const lit = act === a.a; ctx.globalAlpha = (act < 0 ? 0.32 : lit ? 0.9 : 0.06) * (1 - d / 120); ctx.strokeStyle = lit ? '#ff6b6b' : TONES[a.a % TONES.length]; ctx.beginPath(); ctx.moveTo(a.px, a.py); ctx.lineTo(b.px, b.py); ctx.stroke();
      }
      for (const n of nodes) { const lit = act === n.a; ctx.globalAlpha = act < 0 ? 0.8 : lit ? 1 : 0.14; ctx.fillStyle = lit ? '#ff6b6b' : TONES[n.a % TONES.length]; ctx.beginPath(); ctx.arc(n.px, n.py, (lit ? 4 : 2.8) * n.z + 0.6, 0, 6.283); ctx.fill(); }
      ctx.globalAlpha = 1;
    };
    const frame = (t: number) => { if (!running) return; draw(t); raf = requestAnimationFrame(frame); };
    const stop = () => { running = false; cancelAnimationFrame(raf); };
    const go = () => { if (reduce || running || document.hidden) return; running = true; raf = requestAnimationFrame(frame); };
    const fit = () => { const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height; cv.width = Math.round(W * d); cv.height = Math.round(H * d); ctx.setTransform(d, 0, 0, d, 0, 0); build(); draw(); };
    const ro = new ResizeObserver(fit); ro.observe(cv);
    const io = new IntersectionObserver(es => es.forEach(e => (e.isIntersecting ? go() : stop()))); io.observe(cv);
    const vis = () => (document.hidden ? stop() : go()); document.addEventListener('visibilitychange', vis);
    const move = (e: PointerEvent) => { if (reduce) return; const r = cv.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width; my = (e.clientY - r.top) / r.height; };
    const host = box.current!; host.addEventListener('pointermove', move);
    const redraw = () => { if (reduce || !running) draw(); }; (cv as HTMLCanvasElement & {redraw?: () => void}).redraw = redraw;
    // Start after the page has painted: the headline and buttons must never wait for the decorative canvas.
    const idle = (window as unknown as {requestIdleCallback?: (f: () => void, o?: {timeout: number}) => number}).requestIdleCallback, kick = () => { fit(); go(); }, handle = idle ? idle(kick, {timeout: 600}) : window.setTimeout(kick, 120);
    return () => { if (!idle) clearTimeout(handle); stop(); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', vis); host.removeEventListener('pointermove', move); };
  }, [areas]);
  const set = (a: Area | null) => { active.current = a?.id ?? null; setProbe(a); (canvas.current as (HTMLCanvasElement & {redraw?: () => void}) | null)?.redraw?.(); };
  return (
    <section ref={box} className="sh-hero" aria-labelledby="sh-h1">
      <canvas ref={canvas} className="sh-field" aria-hidden="true" />
      <div className="sh-hero-in">
        <p className="sh-kicker">ADIVAS School of Future Technologies · Madurai</p>
        <h1 id="sh-h1">{headline}</h1>
        <p className="sh-lede">Courses in AI, data analytics, software development, cloud, digital skills and career preparation. Every course has weekly labs, checkpoints and a project you can show.</p>
        <ul className="sh-chips" aria-label="Explore skill areas">
          {areas.map(a => <li key={a.id}><a href={a.href} onMouseEnter={() => set(a)} onFocus={() => set(a)} onMouseLeave={() => set(null)} onBlur={() => set(null)}>{a.label}<small>{a.courses}</small></a></li>)}
        </ul>
        <p className="sh-probe" aria-live="polite">{probe ? <><b>{probe.label}</b> · {probe.courses} course{probe.courses === 1 ? '' : 's'}. You will build {probe.builds}.</> : 'Point at a skill area to see what you will build there.'}</p>
        <div className="sh-cta">
          <a className="sh-btn red" href="/school/courses">Explore Courses <ArrowUpRight size={18} aria-hidden="true" /></a>
          <a className="sh-btn line" href="/school/path">Discover Your Learning Path</a>
        </div>
      </div>
    </section>
  );
}
