'use client';
import {useCallback, useEffect, useRef, useState} from 'react';
import {api} from './portal-kit';
import {Chip} from './ds';
import './module-videos.css';

/**
 * Module videos in the learner's course page (phase 0: unlisted videos on the institute's YouTube channel, played in the privacy-enhanced embed).
 * - The server decides which videos a learner may see (enrolled, week opened, published); this file only draws them. It never receives or shows a video link.
 * - The YouTube IFrame API script is loaded only when a learner opens a video, never with the page.
 * - A faint watermark with the learner's name and the last 4 characters of their id drifts over the player. The player's own full-screen button is switched off so the
 *   watermark cannot be dropped; "Full screen" below fills the screen with the player and the watermark together.
 */
type Any = any;
export type VideoCtx = {data: Any | null; patch: (id: string, p: Any) => void};

/** `enabled` comes from the server (module videos are a release switch); while it is false no request is made and nothing is shown. */
export function useCourseVideos(courseId: string, enabled: boolean): VideoCtx {
  const [data, setData] = useState<Any | null>(null);
  useEffect(() => { if (!enabled) { setData(null); return; } let live = true; api(`/api/video?op=module&course=${encodeURIComponent(courseId)}`).then(d => { if (live) setData(d); }).catch(() => { if (live) setData(null); }); return () => { live = false; }; }, [courseId, enabled]);
  const patch = useCallback((id: string, p: Any) => setData((d: Any) => d && {...d, weeks: d.weeks.map((w: Any) => { const videos = w.videos.map((v: Any) => (v.id === id ? {...v, ...p} : v)), done = videos.filter((v: Any) => v.completed).length; return {...w, videos, done, percent: videos.length ? Math.round(100 * done / videos.length) : 0}; })}), []);
  return {data, patch};
}

const clock = (s: number | null) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '');
let apiReady: Promise<Any> | null = null;
function loadYouTube(): Promise<Any> {
  const w = window as Any;
  if (w.YT?.Player) return Promise.resolve(w.YT);
  if (!apiReady) apiReady = new Promise((ok, no) => {
    const prev = w.onYouTubeIframeAPIReady;
    w.onYouTubeIframeAPIReady = () => { prev?.(); ok(w.YT); };
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.async = true; s.onerror = () => { apiReady = null; no(new Error('The video player could not be loaded. Check your connection and try again.')); };
    document.head.appendChild(s);
  });
  return apiReady;
}

function Player({v, mark, onSaved, onEnded}: {v: Any; mark: {name: string; tag: string}; onSaved: (p: Any) => void; onEnded: () => void}) {
  const host = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null), player = useRef<Any>(null), timer = useRef<ReturnType<typeof setInterval> | null>(null), started = useRef(false);
  const [err, setErr] = useState(''), [ready, setReady] = useState(false);
  const send = useCallback((event: string) => {
    const p = player.current; if (!p?.getCurrentTime) return;
    const position = Math.floor(p.getCurrentTime() || 0), duration = Math.floor(p.getDuration?.() || 0);
    api('/api/video', {op: 'progress', videoId: v.id, position, ...(duration > 0 ? {duration} : {}), event}).then(onSaved).catch(() => { /* a missed save is made up by the next one */ });
  }, [v.id, onSaved]);
  useEffect(() => {
    let dead = false;
    loadYouTube().then(YT => {
      if (dead || !host.current) return;
      const resume = v.lastPosition > 5 && (!v.durationSeconds || v.lastPosition < v.durationSeconds - 10) ? v.lastPosition : 0;
      player.current = new YT.Player(host.current, {host: 'https://www.youtube-nocookie.com', videoId: v.ref, width: '100%', height: '100%',
        playerVars: {rel: 0, modestbranding: 1, playsinline: 1, enablejsapi: 1, fs: 0, disablekb: 0, start: resume, origin: location.origin},
        events: {onReady: () => setReady(true), onError: () => setErr('This video could not be played right now. Please try again later or tell your trainer.'),
          onStateChange: (e: Any) => {
            if (e.data === YT.PlayerState.PLAYING) { if (!started.current) { started.current = true; send('start'); } if (!timer.current) timer.current = setInterval(() => send('tick'), 15000); }
            else { if (timer.current) { clearInterval(timer.current); timer.current = null; } if (e.data === YT.PlayerState.PAUSED) send('pause'); if (e.data === YT.PlayerState.ENDED) { send('end'); onEnded(); } }
          }}});
    }).catch(e => setErr(e.message));
    return () => { dead = true; if (timer.current) clearInterval(timer.current); send('pause'); try { player.current?.destroy?.(); } catch { /* already gone */ } };
  }, [v.ref]);   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="vw-stage">
      <div className="vw-frame" ref={box}>
        <div ref={host} />
        <div className="vw-mark" aria-hidden="true">{mark.name} · {mark.tag}</div>
      </div>
      {err ? <p className="st-msg err" role="alert">{err}</p> : !ready && <p className="vw-note" role="status">Loading the player…</p>}
      <div className="vw-tools"><button type="button" className="ds-btn" onClick={() => { const el = box.current; if (el?.requestFullscreen) void el.requestFullscreen(); }}>Full screen</button></div>
    </div>
  );
}

function Card({v, i, mark, ctx, openId, setOpen, next}: {v: Any; i: number; mark: Any; ctx: VideoCtx; openId: string; setOpen: (id: string) => void; next: Any}) {
  const open = openId === v.id, wasDone = useRef(v.completed), [live, setLive] = useState('');
  const saved = useCallback((p: Any) => { ctx.patch(v.id, {lastPosition: p.lastPosition, maxPosition: p.maxPosition, percent: p.percent, completed: p.completed}); if (p.completed && !wasDone.current) { wasDone.current = true; setLive(`${v.title} is complete.`); } }, [ctx.patch, v.id, v.title]);   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <article className={'vw-card' + (v.completed ? ' done' : '')} id={'video-' + v.id} aria-labelledby={'vt-' + v.id}>
      <header>
        <i className={v.completed ? 'cl-tick on' : 'cl-tick'} aria-hidden="true">{v.completed ? '✓' : String(i + 1)}</i>
        <div><h4 id={'vt-' + v.id}>{v.title}</h4>
          <p className="vw-meta">{v.module && <>{v.module} · </>}{v.durationSeconds ? clock(v.durationSeconds) + ' · ' : ''}{v.completed ? <Chip tone="ok">Complete</Chip> : v.percent > 0 ? `${v.percent}% watched` : 'Not started'}</p></div>
        <button type="button" className="ds-btn primary" aria-expanded={open} onClick={() => setOpen(open ? '' : v.id)}>{open ? 'Close player' : v.lastPosition > 5 && !v.completed ? 'Resume' : v.completed ? 'Watch again' : 'Watch'}</button>
      </header>
      {v.description && <p className="vw-desc">{v.description}</p>}
      {open && <>
        {v.source === 'drive'
          ? <p className="vw-note"><a className="ds-btn" href={`https://drive.google.com/file/d/${encodeURIComponent(v.ref)}/view`} target="_blank" rel="noopener noreferrer">Open the class recording</a> Sign in with the Google account your institute gave you.</p>
          : <Player v={v} mark={mark} onSaved={saved} onEnded={() => { /* completion is decided by the server */ }} />}
        <p className="vw-note">Please do not share this video. It is for enrolled learners, and your name is shown on it.</p>
        {next && <p><a className="vw-next" href={'#video-' + next.id} onClick={() => setOpen(next.id)}>Next video: {next.title}</a></p>}
      </>}
      <p className="sr-only" role="status" aria-live="polite">{live}</p>
      {v.transcript && <details className="vw-more"><summary>Transcript</summary><div className="vw-text">{String(v.transcript).split(/\n\n+/).map((p: string, k: number) => <p key={k}>{p}</p>)}</div></details>}
      {v.resources?.length > 0 && <details className="vw-more"><summary>Resources ({v.resources.length})</summary><ul>{v.resources.map((r: Any) => <li key={r.url}><a href={r.url} target="_blank" rel="noopener noreferrer">{r.title}</a></li>)}</ul></details>}
    </article>
  );
}

/** The videos of one week, or of every opened week when `week` is not given. Shows nothing when there are none (most weeks, for now). */
export function WeekVideos({ctx, week}: {ctx: VideoCtx; week?: number}) {
  const [openId, setOpen] = useState('');
  const d = ctx.data; if (!d) return null;
  const weeks = d.weeks.filter((w: Any) => week === undefined || w.week === week); if (!weeks.length) return null;
  const all: Any[] = d.weeks.flatMap((w: Any) => w.videos);
  return <>{weeks.map((w: Any) => (
    <section key={w.week} className="vw" aria-label={`Videos for week ${w.week}`}>
      <h3>Videos{week === undefined ? ` · week ${w.week}` : ''} <small>{w.done} of {w.total} complete</small></h3>
      {w.videos.map((v: Any, i: number) => <Card key={v.id} v={v} i={i} mark={d.watermark} ctx={ctx} openId={openId} setOpen={setOpen} next={all[all.findIndex((x: Any) => x.id === v.id) + 1] ?? null} />)}
    </section>))}</>;
}
