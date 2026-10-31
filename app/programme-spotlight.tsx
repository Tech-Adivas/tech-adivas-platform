import {ArrowRight, Check} from 'lucide-react';
import {BrochureButton} from './brochure-request';
import {hoursLabel, capLabel} from '@/lib/programmes';
import {liveProgrammes} from '@/lib/programmes-live';

/** The hero's right-hand card: the one public programme at a glance, with real facts from its data. No figures about outcomes, no fee. */
export async function ProgrammeSpotlight() {
  const p = (await liveProgrammes())[0];
  if (!p) return null;
  const sessions = p.weeks.length * 3;
  return <aside className="ui-spot" aria-labelledby="ui-spot-h">
    <div className="ui-spot__top"><span className="ui-spot__tag">Flagship programme</span><span className="ui-spot__soon">Planned intake</span></div>
    <h2 id="ui-spot-h">{p.title}</h2>
    {p.tagline && <p className="ui-spot__sub">{p.tagline}</p>}
    {p.lede && <p className="ui-spot__lede">{p.lede}</p>}
    <ul className="ui-spot__pills" aria-label="Programme facts"><li>{p.duration}</li><li>{sessions} live sessions</li><li>{capLabel(p.cap).replace('Up to ', 'Cohort of ').replace(' learners, ', ' · ')}</li></ul>
    {p.modules && <ol className="ui-spot__mods" aria-label="Eight modules">{p.modules.map((m, i) => <li key={m}><b>{String(i + 1).padStart(2, '0')}</b>{m}</li>)}</ol>}
    {p.graduates && <ul className="ui-spot__grad" aria-label="You graduate with">{p.graduates.map(g => <li key={g}><Check size={15} aria-hidden="true" />{g}</li>)}</ul>}
    <div className="ui-spot__cta"><a className="ui-btn ui-spot__main" href={'/school/programmes/' + p.slug}>View programme <ArrowRight size={17} aria-hidden="true" /></a><BrochureButton programme={p.slug} title={p.title} className="ui-spot__link" /></div>
    <p className="ui-spot__foot">{hoursLabel(p.hours)}. Fee, dates and entry level are confirmed by a counsellor.</p>
  </aside>;
}
