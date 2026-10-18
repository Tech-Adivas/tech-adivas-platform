'use client';
import {useEffect, useId, useMemo, useRef, useState} from 'react';
import {ArrowUpRight} from 'lucide-react';
import {LINKS, NODES, STARTS, TIERS, activeNodes, goalOf, goalsFor, nodeCourses, pathLinks, pathTo, projectDeck, routeForNode, routeIds, shortFit, type Aud, type RouteCourse} from '@/lib/route-hero';

type Area = {id: string; label: string; builds: string; href: string; courses: number};
type View = 'route' | 'circuit' | 'ticket' | 'projects';
const VIEWS: {id: View; label: string}[] = [{id: 'route', label: 'Route'}, {id: 'circuit', label: 'Circuit'}, {id: 'ticket', label: 'Ticket'}, {id: 'projects', label: 'Projects'}];
/** Positions of the seven circuit nodes in a 900 x 300 drawing. */
const POS: Record<string, [number, number]> = {digital: [80, 150], code: [300, 80], systems: [300, 220], data: [470, 80], cloud: [470, 220], ai: [680, 150], career: [820, 150]};

/**
 * The homepage hero. One learning route, shown three ways that share the same two choices (where you start, what you want to do):
 * a route line, a skill circuit and a ticket, plus a fourth way in: swipe through real portfolio projects. Everything is real: programme names, published lengths and portfolio projects.
 * Lengths are the published programme lengths added together; routes are suggestions, not promises, and no fee or outcome claim appears.
 * With an `ask` box (the school home) the planner is left out: the ask box already suggests a path, so the hero shows one way in.
 * Without scripts the page still carries the headline, both buttons and the skill-area links; motion stops under "reduce motion".
 */
export function RouteHero({headline, areas, courses, lede, ask}: {headline: React.ReactNode; areas: Area[]; courses: Record<string, RouteCourse>; lede?: React.ReactNode; ask?: React.ReactNode}) {
  const uid = useId(), [from, setFromRaw] = useState<Aud>(2), [goal, setGoal] = useState<string>(goalsFor(2)[0].id), [view, setView] = useState<View>('route'), [node, setNode] = useState<string | null>(null), [msg, setMsg] = useState(''), [di, setDi] = useState(0), [liked, setLiked] = useState<string[]>([]);
  const goals = goalsFor(from), g = goalOf(from, goal), ids = useMemo(() => { const viaNode = node ? routeForNode(node, from, courses) : []; return (viaNode.length ? viaNode : routeIds(g.id, from)).filter(i => courses[i]); }, [g.id, from, courses, node]);
  const pathNodes = useMemo(() => (node ? pathTo(node) : []), [node]);
  const act = useMemo(() => (node ? {nodes: new Set(pathNodes), links: pathLinks(pathNodes)} : activeNodes(ids)), [node, pathNodes, ids]);
  const setFrom = (a: Aud) => { setFromRaw(a); setGoal(goalsFor(a)[0].id); setNode(null); setDi(0); setLiked([]); };
  const tier = TIERS[from], lvl = (l: string) => l.charAt(0).toUpperCase() + l.slice(1);
  const pickedNode = NODES.find(n => n.id === node), goalLabel = pickedNode ? `Build skills in ${pickedNode.label}` : g.label, startLabel = STARTS[from].label;
  const detail = NODES.find(n => n.id === node), nodeIds = node ? nodeCourses(node, from, courses) : [], deck = useMemo(() => projectDeck(courses, from, 10, ids), [courses, from, ids]);
  useEffect(() => { setDi(0); setLiked([]); }, [deck.join('|')]);
  const swipe = (yes: boolean) => { const id = deck[di]; if (!id) return; if (yes) setLiked(l => [...l, id]); setDi(d => d + 1); };
  const drag = useRef<{x: number} | null>(null);
  const down = (e: React.PointerEvent<HTMLDivElement>) => { drag.current = {x: e.clientX}; e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.style.transition = 'none'; };
  const move = (e: React.PointerEvent<HTMLDivElement>) => { if (!drag.current) return; const dx = e.clientX - drag.current.x; e.currentTarget.style.transform = `translateX(${dx}px) rotate(${dx / 20}deg)`; };
  const up = (e: React.PointerEvent<HTMLDivElement>) => { if (!drag.current) return; const dx = e.clientX - drag.current.x; drag.current = null; e.currentTarget.style.transition = ''; if (Math.abs(dx) > 90) swipe(dx > 0); else e.currentTarget.style.transform = ''; };
  const text = () => `My ADIVAS route (${startLabel.replace(/ \(.*\)/, '').toLowerCase()}): ${goalLabel.toLowerCase()}\n` + ids.map((i, k) => `${k + 1}. ${courses[i].title} (${lvl(courses[i].level)}), ${courses[i].months}, ${courses[i].hours} hours. You build: ${courses[i].project}`).join('\n') + '\nA suggestion; a counsellor confirms batches and availability.';
  const copy = () => { (navigator.clipboard?.writeText ? navigator.clipboard.writeText(text()) : Promise.reject()).then(() => setMsg('Route copied. Paste it into a message or bring it to a counsellor.'), () => setMsg('Copy is not available here. Use Print instead.')); };
  const tabId = (v: View) => `${uid}-t-${v}`, panelId = (v: View) => `${uid}-p-${v}`;
  const key = (e: React.KeyboardEvent, i: number) => { const to = e.key === 'ArrowRight' ? (i + 1) % 4 : e.key === 'ArrowLeft' ? (i + 3) % 4 : e.key === 'Home' ? 0 : e.key === 'End' ? 3 : -1; if (to >= 0) { e.preventDefault(); setView(VIEWS[to].id); document.getElementById(tabId(VIEWS[to].id))?.focus(); } };
  return (
    <section className="rh" aria-labelledby="sh-h1">
      <div className={'rh-in' + (ask ? ' solo' : '')}>
        <div className="rh-copy">
          <p className="rh-kicker">ADIVAS School of Future Technologies · Madurai</p>
          <h1 id="sh-h1">{headline}</h1>
          <p className="rh-lede">{lede ?? 'Courses in AI, data analytics, software development, cloud, digital skills and career preparation. Every course has weekly labs, checkpoints and a project you can show.'}</p>
          {ask}
          <div className="rh-cta">
            <a className="sh-btn red" href="/school/courses">Explore Courses <ArrowUpRight size={18} aria-hidden="true" /></a>
            <a className="sh-btn line" href="/school/path">Discover Your Learning Path</a>
          </div>
          <ul className="rh-chips" aria-label="Explore skill areas">{areas.map(a => <li key={a.id}><a href={a.href}>{a.label}<small>{a.courses}</small></a></li>)}</ul>
        </div>

        {!ask && <div className="rh-panel">
          <p className="rh-q"><b>Plan your route</b> in two taps</p>
          <div className="rh-sel">
            <label>I am a<select value={from} onChange={e => setFrom(+e.target.value as Aud)}>{STARTS.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
            <label>I want to<select value={g.id} onChange={e => { setGoal(e.target.value); setNode(null); }}>{goals.map(x => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
          </div>
          <p className="rh-note">{from === 0 ? 'Showing foundation and beginner programmes for school students.' : from === 1 ? 'Showing programmes for college students and graduates.' : 'Showing programmes for people already at work.'}</p>
          <div className="rh-tabs" role="tablist" aria-label="Show my route as">
            {VIEWS.map((v, i) => <button key={v.id} id={tabId(v.id)} role="tab" type="button" aria-selected={view === v.id} aria-controls={panelId(v.id)} tabIndex={view === v.id ? 0 : -1} onClick={() => setView(v.id)} onKeyDown={e => key(e, i)}>{v.label}</button>)}
          </div>

          <div id={panelId('route')} role="tabpanel" aria-labelledby={tabId('route')} hidden={view !== 'route'} className="rh-view">
            {pickedNode && <p className="rh-pick">Route to <b>{pickedNode.label}</b>, built from the skill area you picked on the Circuit. <button type="button" onClick={() => setNode(null)}>Back to my recommended route</button></p>}
            <ol className="rh-route" key={goal + from + (node ?? '')}>
              {ids.map((i, k) => <li key={i} style={{['--k' as string]: k}}><span className="rh-st" aria-hidden="true">{k + 1}</span><div><a href={courses[i].href}>{courses[i].title}</a><small>{lvl(courses[i].level)} · {courses[i].months} · {courses[i].hours} training hours</small>{courses[i].project && <span className="rh-build">You build: {courses[i].project}</span>}{courses[i].fit[tier] && <span className="rh-fit">Suits: {shortFit(courses[i].fit[tier], 120)}</span>}</div></li>)}
            </ol>
          </div>

          <div id={panelId('circuit')} role="tabpanel" aria-labelledby={tabId('circuit')} hidden={view !== 'circuit'} className="rh-view">
            <svg className="rh-svg" viewBox="0 0 900 300" role="group" aria-label="Skill circuit. The lit path is your route.">
              {LINKS.map(([a, b]) => { const on = act.links.some(([x, y]) => x === a && y === b); return <path key={a + b} className={'rh-tr' + (on ? ' on' : '')} d={`M${POS[a][0]} ${POS[a][1]} L${POS[b][0]} ${POS[b][1]}`} />; })}
              {NODES.map(n => <g key={n.id} className={'rh-nd' + (act.nodes.has(n.id) ? ' on' : '') + (node === n.id ? ' pick' : '') + (nodeCourses(n.id, from, courses).length ? '' : ' off')} transform={`translate(${POS[n.id][0]},${POS[n.id][1]})`} tabIndex={0} role="button" aria-label={`${n.label}${act.nodes.has(n.id) ? ', on your route' : ''}${nodeCourses(n.id, from, courses).length ? '' : ', no programme at your level yet'}`} onClick={() => setNode(n.id)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setNode(n.id); } }}><circle r="28" /><text textAnchor="middle" y="5">{n.label}</text></g>)}
            </svg>
            <ul className="rh-nodes" aria-label="Skill areas">{NODES.map(n => <li key={n.id}><button type="button" className={(act.nodes.has(n.id) ? 'on ' : '') + (node === n.id ? 'pick ' : '') + (nodeCourses(n.id, from, courses).length ? '' : 'off')} aria-pressed={node === n.id} onClick={() => setNode(n.id)}>{n.label}</button></li>)}</ul>
            <div className="rh-card" aria-live="polite">{detail && <button type="button" className="rh-back" onClick={() => setNode(null)}>Back to my recommended route</button>}{detail ? <>
              <b>{pathNodes.map(id => NODES.find(n => n.id === id)?.label).join(' → ')}</b>
              <ol className="rh-pathlist">{pathNodes.map(id => { const n = NODES.find(x => x.id === id)!, cs = nodeCourses(id, from, courses); return <li key={id}><strong>{n.label}</strong>{cs.length ? <span className="rh-cl">{cs.map(i => <a key={i} href={courses[i].href}>{courses[i].title} ({lvl(courses[i].level)}, {courses[i].months})</a>)}</span> : <span className="rh-none">No programme in this area is offered at your level yet.</span>}</li>; })}</ol>
              <span>{detail.blurb} A counsellor can suggest where to start.</span></> : <><b>Your route lights up</b><span>The bright path is your route. Pick any skill area and the path, the route, the ticket and the projects all change to lead there.</span></>}</div>
          </div>

          <div id={panelId('ticket')} role="tabpanel" aria-labelledby={tabId('ticket')} hidden={view !== 'ticket'} className="rh-view">
            <div className="rh-ticket">
              <div className="rh-tmain">
                <h2>ADIVAS learning route</h2>
                <p className="rh-ft"><span>{startLabel.replace(/ \(.*\)/, '')}</span><i aria-hidden="true" /><span>{goalLabel}</span></p>
                <ol className="rh-stops">{ids.map(i => <li key={i}><span className="rh-dot" aria-hidden="true" /><span><b>{courses[i].title}</b>{courses[i].project && <small>You build: {courses[i].project}</small>}{courses[i].fit[tier] && <small>Suits: {shortFit(courses[i].fit[tier], 110)}</small>}</span><em>{courses[i].months}</em></li>)}</ol>
              </div>
              <div className="rh-stub"><div><small>Your route</small><strong>{ids.length} programmes</strong><small>{ids.length} projects you build</small></div><div className="rh-bars" aria-hidden="true" /></div>
            </div>
            <div className="rh-acts"><a className="sh-btn red" href={`/school/contact?interest=${encodeURIComponent('Learning route: ' + goalLabel)}`}>Talk to a counsellor</a><button type="button" className="rh-ghost" onClick={copy}>Copy my route</button><button type="button" className="rh-ghost" onClick={() => window.print()}>Print</button></div>
            <p className="rh-msg" role="status">{msg}</p>
          </div>


          <div id={panelId('projects')} role="tabpanel" aria-labelledby={tabId('projects')} hidden={view !== 'projects'} className="rh-view">
            {di < deck.length ? <>
              <p className="sr-only">Use the left and right arrow keys, or the buttons below, to move between projects.</p>
              <div className="rh-deck" role="group" aria-label={`Project ${di + 1} of ${deck.length}`} tabIndex={0} onKeyDown={e => { if (e.key === 'ArrowRight') swipe(true); if (e.key === 'ArrowLeft') swipe(false); }}>
                {deck[di + 1] && <div className="rh-card2 back" aria-hidden="true"><b>{courses[deck[di + 1]].project}</b></div>}
                <div className={'rh-card2' + (di === 0 ? ' nudge' : '')} key={deck[di]} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
                  <span className="rh-k">Portfolio project · {lvl(courses[deck[di]].level)}</span><b>{courses[deck[di]].project}</b><p>{courses[deck[di]].problem}</p>
                  {courses[deck[di]].fit[tier] && <small className="rh-fit2">Suits: {shortFit(courses[deck[di]].fit[tier], 130)}</small>}
                  <small>From <a href={courses[deck[di]].href}>{courses[deck[di]].title}</a> · {courses[deck[di]].hours} hours · {courses[deck[di]].months}</small>
                </div>
              </div>
              <div className="rh-swb"><button type="button" className="rh-ghost" onClick={() => swipe(false)}>← Not for me</button><button type="button" className="rh-yes" onClick={() => swipe(true)}>I would build this →</button></div>
              <p className="rh-count" aria-hidden="true">{di + 1} of {deck.length}</p>
            </> : <div className="rh-matches" aria-live="polite">
              {liked.length ? <><b>Your matches</b><ul>{liked.map(id => <li key={id}><span><a href={courses[id].href}>{courses[id].title}</a><small>{lvl(courses[id].level)} · You build: {courses[id].project}</small></span><em>{courses[id].months}</em></li>)}</ul><p>{liked.length} programme{liked.length === 1 ? '' : 's'} matched your taste.</p></> : <p>You skipped everything. Try again, or talk to a counsellor and we will help you find a start.</p>}
              <div className="rh-acts"><button type="button" className="rh-ghost" onClick={() => { setDi(0); setLiked([]); }}>Swipe again</button><a className="sh-btn red" href="/school/contact?interest=Learning%20route">Talk to a counsellor</a></div>
            </div>}
          </div>

          <p className="rh-fine">Goals, programmes and projects change with who you are. Routes are suggestions built from real ADIVAS programmes, with each programme's published length. A counsellor confirms batches and availability.</p>
        </div>}
      </div>
    </section>
  );
}
