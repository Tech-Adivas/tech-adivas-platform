import {programmes, tierNames} from '@/lib/programmes';
import './next-hero.css';

/** The four pathways and their planned programmes, shown under the live course list. Planned programmes carry no fee. */
export function ProgrammePathways() {
  return <section className="nx nx-sec nx-pathways" aria-labelledby="pw-h"><div className="nx-wrap">
    <p className="nx-kick">Four pathways</p>
    <h2 id="pw-h">Coming next: programmes built around working systems</h2>
    <p className="nx-lede">Planned programmes in four pathways. They end in a capstone you present and defend, while the courses above end in a Portfolio Project and a Checkpoint. Where a planned programme covers ground a current course covers, its page says how they differ. A counsellor confirms dates and fees.</p>
    {tierNames.map(([tier, name]) => <div key={tier} className="nx-proof"><h3>{name}</h3>
      <ul className="nx-later">{programmes.filter(p => p.tier === tier).map(p => <li key={p.code}>
        <small className="nx-status">Planned · {p.code}</small>
        <strong><a href={'/school/programmes/' + p.slug}>{p.title}</a></strong><span>{p.duration}</span>
      </li>)}</ul></div>)}
  </div></section>;
}
