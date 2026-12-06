import {listedProgrammes as programmes, tierNames} from '@/lib/programmes';
import './styles/ui.css';

/** The four pathways and their planned programmes, shown under the live course list. Planned programmes carry no fee. */
export function ProgrammePathways() {
  return <section className="ui ui-pathways" aria-labelledby="pw-h"><div className="ui-wrap">
    <p className="ui-eyebrow">Four pathways</p>
    <h2 id="pw-h">Coming next: programmes built around working systems</h2>
    <p className="ui-lede">Planned programmes in four pathways. They end in a capstone you present and defend, while the courses above end in a Portfolio Project and a Checkpoint. Where a planned programme covers ground a current course covers, its page says how they differ. A counsellor confirms dates and fees.</p>
    {tierNames.map(([tier, name]) => <div key={tier} className="ui-path"><header><h3>{name}</h3><span>{programmes.filter(p => p.tier === tier).length} programmes</span></header>
      {programmes.filter(p => p.tier === tier).map(p => <a key={p.code} className="ui-row ui-row--simple" href={'/school/programmes/' + p.slug}><span className="t"><b>{p.title}</b><small>{p.code} · {p.duration}</small></span><span className="go">View syllabus →</span></a>)}</div>)}
  </div></section>;
}
