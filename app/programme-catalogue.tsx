'use client';
import {rupees} from '@/lib/fee-format';
import {useState} from 'react';
import {Search, Layers, Sprout, Network, Rocket, Crown, ArrowRight} from 'lucide-react';
import {EducationHeader, EducationFooter} from './education';
import './styles/ui.css';

export type ProgRow = {code: string; slug: string; title: string; tier: number; tierName: string; audience: string; duration: string; hours: string; fee?: number; status: string};
const ICON = [Sprout, Network, Rocket, Crown];
const CAT = ['software', 'genai', 'data', 'work'];

export function ProgrammeCatalogue({rows, tiers}: {rows: ProgRow[]; tiers: [number, string][]}) {
  const [tier, setTier] = useState<number | null>(null), [q, setQ] = useState('');
  const term = q.trim().toLowerCase();
  const inTier = (t: number | null) => rows.filter(r => (t === null || r.tier === t) && (!term || (r.title + ' ' + r.code + ' ' + r.audience).toLowerCase().includes(term)));
  const list = inTier(tier);
  return <>
    <EducationHeader />
    <main id="main" className="ui">
      <header className="ui-phero ui-phero--compact"><div className="ui-phero__in">
        <ol className="ui-crumbs" aria-label="Breadcrumb"><li><a href="/school">ADIVAS</a></li><li><a href="/school/learning-paths">Learning Paths</a></li><li aria-current="page">Programmes</li></ol>
        <p className="ui-eyebrow">Programmes</p>
        <h1>Programmes that end in a capstone <span className="ui-grad">you defend.</span></h1>
        <p className="ui-lede">{rows.length} planned {rows.length === 1 ? 'programme' : 'programmes'}{tiers.length > 1 ? ` in ${tiers.length} pathways` : ''}. A counsellor confirms intake dates; <a href="/school/diagnostic">take the diagnostic</a> to find your starting point.</p>
        <label className="ui-herosearch sf"><Search size={20} aria-hidden="true" /><span className="sr-only">Search programmes</span><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search programmes…" maxLength={80} /></label>
      </div></header>
      <div className="ui-wrap">
        {tiers.length > 1 && <nav className="ui-cats ui-cats--4" aria-label="Pathways">
          <button type="button" aria-pressed={tier === null} onClick={() => setTier(null)}><span className="ui-cats__ic" data-cat="all"><Layers size={20} aria-hidden="true" /></span><b>All pathways</b><small>{inTier(null).length} programmes</small></button>
          {tiers.map(([t, name], i) => { const Icon = ICON[i % 4]; return <button key={t} type="button" data-cat={CAT[i % 4]} aria-pressed={tier === t} onClick={() => setTier(tier === t ? null : t)}><span className="ui-cats__ic" data-cat={CAT[i % 4]}><Icon size={20} aria-hidden="true" /></span><b>{name}</b><small>{inTier(t).length} programmes</small></button>; })}
        </nav>}
        <div className="ui-bar"><p role="status" aria-live="polite">{list.length} of {rows.length} {rows.length === 1 ? 'programme' : 'programmes'}</p></div>
        <ul className="ui-courses ui-courses--3" key={tier + '|' + term}>
          {list.map((p, i) => { const ti = tiers.findIndex(x => x[0] === p.tier), cat = CAT[ti % 4]; return <li key={p.code} style={{['--i' as string]: Math.min(i, 12)}}><article className="ui-cc" data-cat={cat}>
            <div className="ui-cc__art" aria-hidden="true"><span className="ui-cc__cat">{p.code}</span><span className="ui-cc__badge">Planned</span></div>
            <h2><a href={'/school/programmes/' + p.slug}>{p.title}</a></h2>
            <p className="ui-cc__out">{p.audience}</p>
            <ul className="ui-cc__meta" aria-label="Programme facts"><li>{p.duration}</li><li>{p.hours}</li><li>{p.status}</li>{p.fee && <li><b>{rupees(p.fee)}</b></li>}</ul>
            <div className="ui-cc__ship ui-cc__ship--none" aria-hidden="true" />
            <div className="ui-cc__foot"><span /><ArrowRight className="ui-cc__arrow" size={18} aria-hidden="true" /></div>
          </article></li>; })}
        </ul>
        {!list.length && <div className="ui-panel" role="status"><h2>No programmes match.</h2><p>Clear the search or <a href="/school/contact?interest=Programme%20guidance">ask a counsellor</a>.</p></div>}
      </div>
    </main>
    <EducationFooter />
  </>;
}
