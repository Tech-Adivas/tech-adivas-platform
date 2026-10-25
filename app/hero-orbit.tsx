import './hero-orbit.css';

/** What a learner works with, one pill each, circling the learning card. Plain words, nothing claimed. */
const SKILLS = ['Python', 'SQL', 'Cloud', 'AI', 'Git', 'Tests'];
const R = 212, C = 260;

/** Animated hero art: two slow rings, a light comet on the track, a pulse from the centre and skill pills in orbit. Decorative; stops moving when the visitor prefers reduced motion. */
export function HeroOrbit() {
  return (
    <svg className="cv-wreath-art ho" viewBox="0 0 520 520" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="ho-core"><stop offset="0" stopColor="#4F7BFF" stopOpacity=".55" /><stop offset="1" stopColor="#4F7BFF" stopOpacity="0" /></radialGradient>
        <linearGradient id="ho-comet" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#FF5A4F" stopOpacity="0" /><stop offset="1" stopColor="#FFB4AE" /></linearGradient>
      </defs>
      <circle className="ho-core" cx={C} cy={C} r="190" fill="url(#ho-core)" />
      <circle className="ho-pulse" cx={C} cy={C} r="120" />
      <circle className="ho-pulse p2" cx={C} cy={C} r="120" />
      <g className="ho-spin slow"><circle cx={C} cy={C} r="246" className="ho-ring dash" /></g>
      <g className="ho-spin rev"><circle cx={C} cy={C} r="170" className="ho-ring dot" /></g>
      <circle cx={C} cy={C} r={R} className="ho-track" />
      <circle cx={C} cy={C} r={R} className="ho-comet" pathLength="100" />
      <g className="ho-orbit">
        {SKILLS.map((s, i) => {
          const a = (i / SKILLS.length) * Math.PI * 2 - Math.PI / 2, x = C + R * Math.cos(a), y = C + R * Math.sin(a), w = 26 + s.length * 9;
          return <g key={s} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}><g className="ho-upright"><rect x={-w / 2} y="-15" width={w} height="30" rx="15" className="ho-pill" /><text y="5" textAnchor="middle" className="ho-label">{s}</text></g></g>;
        })}
      </g>
    </svg>
  );
}
