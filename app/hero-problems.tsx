'use client';
import {useEffect, useState} from 'react';

/**
 * Real problems in Indian daily life that a learner here could help solve with AI. Each is a plain problem statement and the kind of build that
 * answers it; no numbers or outcome claims. Rotates every 6 s (never under reduced motion, paused on hover or focus); only the current one is in the page, so the home page stays short.
 */
const ITEMS = [
  {p: 'A farmer finds leaf spots, no expert near.', a: 'Build: a plant disease checker in Tamil.'},
  {p: 'People miss government schemes they qualify for.', a: 'Build: an assistant that reads the rules and guides each family in their own language.'},
  {p: 'A village clinic has one doctor and a long queue.', a: 'Build: a symptom intake helper that flags urgent cases for a human to review.'},
  {p: 'UPI and phone scams cost families their savings.', a: 'Build: a message scanner that warns before someone taps or pays.'},
  {p: 'Small traders and fishers need a clear local weather warning.', a: 'Build: a forecast explainer in simple spoken language.'},
  {p: 'Good study material is mostly in English.', a: 'Build: a tutor that explains a lesson in Tamil and checks the learner understood.'},
];

/** One small animated scene per problem: the problem on the left, an AI step in the middle, the result on the right. No text, so it adds no words. */
const Chip = () => <g><circle className="pv-ring" cx="160" cy="60" r="22" /><rect x="142" y="42" width="36" height="36" rx="10" className="pv-chip" /><path className="pv-spark" d="M160 49l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" /></g>;
const Flow = () => <g className="pv-flow"><path d="M92 60H136" /><path d="M184 60H228" /></g>;
const SCENES = [
  /* crop leaf: scan finds the spots, result is a healthy-or-treated check */
  <g key="0"><path className="pv-leaf" d="M30 78C30 40 62 26 86 30c2 30-14 54-56 48z" /><path className="pv-vein" d="M34 74C50 62 64 50 80 36" />
    {[[52, 46], [66, 60], [48, 64]].map(([x, y], i) => <g key={i}><circle className="pv-spot" cx={x} cy={y} r="3.4" style={{animationDelay: `${i * 0.4}s`}} /><rect className="pv-box" x={x - 8} y={y - 8} width="16" height="16" rx="3" style={{animationDelay: `${i * 0.4}s`}} /></g>)}
    <rect className="pv-scan" x="28" y="26" width="3" height="56" rx="1.5" /><Flow /><Chip />
    <path className="pv-leaf pv-leaf--ok" d="M246 80C246 44 274 32 296 36c2 28-12 50-50 44z" /><g className="pv-pop"><circle cx="286" cy="34" r="12" className="pv-okc" /><path className="pv-tick" d="M280 34l4 4 8-9" /></g></g>,
  /* schemes: forms in, matched ticks out */
  <g key="1"><g className="pv-docs">{[0, 1, 2].map(i => <rect key={i} x={34 + i * 8} y={30 - i * 5} width="46" height="58" rx="6" className="pv-doc" />)}{[44, 54, 64].map(y => <path key={y} className="pv-line" d={`M46 ${y}H${y === 64 ? 62 : 70}`} />)}</g><Flow /><Chip />
    {[0, 1, 2].map(i => <g key={i} className="pv-pop" style={{animationDelay: `${i * 0.6}s`}}><rect x="236" y={26 + i * 26} width="52" height="20" rx="6" className="pv-doc" /><circle cx="248" cy={36 + i * 26} r="6" className="pv-okc" /><path className="pv-tick" d={`M245 ${36 + i * 26}l2 2 4-5`} /><path className="pv-line" d={`M258 ${36 + i * 26}H280`} /></g>)}</g>,
  /* clinic queue: the urgent patient jumps to the front */
  <g key="2">{[0, 1, 2, 3, 4].map(i => <g key={i}><circle cx={30 + i * 16} cy="52" r="5.5" className={i === 4 ? 'pv-person pv-person--urgent' : 'pv-person'} /><path className="pv-body" d={`M${24 + i * 16} 76a6 6 0 0 1 12 0z`} /></g>)}<Flow /><Chip />
    {[0, 1, 2, 3, 4].map(i => <g key={i} className={i === 0 ? 'pv-jump' : undefined}><circle cx={236 + i * 16} cy="52" r="5.5" className={i === 0 ? 'pv-person pv-person--urgent' : 'pv-person'} /><path className="pv-body" d={`M${230 + i * 16} 76a6 6 0 0 1 12 0z`} /></g>)}</g>,
  /* scam message is scanned and stopped by a shield */
  <g key="3"><g className="pv-shake"><rect x="28" y="28" width="68" height="44" rx="10" className="pv-bubble" /><path d="M42 72l-6 12 18-12z" className="pv-bubble" /><path className="pv-line" d="M40 44H84M40 54H72" /><circle cx="86" cy="30" r="9" className="pv-warn" /><path className="pv-bang" d="M86 25v6M86 34v1" /></g><Flow /><Chip />
    <g className="pv-pop"><path className="pv-shield" d="M262 26l26 8v20c0 16-12 26-26 32-14-6-26-16-26-32V34z" /><path className="pv-tick" d="M251 58l8 8 14-16" /></g></g>,
  /* weather: rain in, a spoken warning out */
  <g key="4"><path className="pv-cloud" d="M40 62a14 14 0 0 1 4-27 20 20 0 0 1 38 4 12 12 0 0 1 2 23z" />{[48, 60, 72].map((x, i) => <path key={x} className="pv-rain" d={`M${x} 70l-4 12`} style={{animationDelay: `${i * 0.3}s`}} />)}<Flow /><Chip />
    <g className="pv-pop"><path className="pv-bell" d="M266 34a16 16 0 0 1 16 16v14l6 6H244l6-6V50a16 16 0 0 1 16-16z" /><circle cx="266" cy="82" r="4" className="pv-okc" /></g><path className="pv-wave pv-wave--a" d="M296 48a18 18 0 0 1 0 26" /><path className="pv-wave pv-wave--b" d="M304 40a30 30 0 0 1 0 42" /></g>,
  /* study material: English block in, a Tamil explanation bubble out */
  <g key="5"><rect x="30" y="28" width="62" height="56" rx="8" className="pv-doc" />{[40, 50, 60, 70].map((y, i) => <path key={y} className="pv-line pv-type" d={`M40 ${y}H${i === 3 ? 62 : 82}`} style={{animationDelay: `${i * 0.25}s`}} />)}<Flow /><Chip />
    <g className="pv-pop"><rect x="232" y="28" width="62" height="42" rx="12" className="pv-bubble" /><path d="M248 70l-2 12 14-12z" className="pv-bubble" /><text x="263" y="58" textAnchor="middle" className="pv-glyph">அ</text></g></g>,
];
export function HeroProblems() {
  const [i, setI] = useState(0);
  const [hold, setHold] = useState(false);
  useEffect(() => {
    if (hold || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => setI(n => (n + 1) % ITEMS.length), 6000);
    return () => clearInterval(t);
  }, [hold]);
  return <div className="ui-prob" role="group" aria-label="Real problems AI can help solve" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}>
    <span className="ui-prob__lead">Real problems</span>
    <div className="ui-prob__stack" aria-live="off">{(() => { const {p, a} = ITEMS[i]; return <div key={i} className="ui-prob__item is-on"><svg className="ui-prob__scene" viewBox="0 0 320 112" aria-hidden="true" focusable="false">{SCENES[i]}</svg><div><b>{p}</b><span>{a}</span></div></div>; })()}</div>
    <div className="ui-prob__dots">{ITEMS.map((_, k) => <button key={k} type="button" aria-label={`Problem ${k + 1}`} aria-current={k === i} className={k === i ? 'is-on' : ''} onClick={() => setI(k)} />)}</div>
  </div>;
}
