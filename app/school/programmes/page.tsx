import {EducationHeader, EducationFooter} from '@/app/education';
import {pageMeta} from '@/lib/seo';
import {listedProgrammes as programmes, tierNames, hoursLabel} from '@/lib/programmes';
import '@/app/next-hero.css';
export const metadata = pageMeta({title: 'Planned programmes', description: 'Planned ADIVAS programmes in four pathways, each ending in a working capstone you present and defend.', path: '/school/programmes', noindex: true});

export default function Page() {
  return <><EducationHeader />
    <main id="main" className="nx"><div className="nx-wrap nx-sec">
      <p className="nx-kick">Programmes</p>
      <h1>Four pathways. {programmes.length} programmes.</h1>
      <p className="nx-lede">Every programme ends in a working capstone you present and defend. These programmes are planned; take the diagnostic and a counsellor will tell you when each intake opens.</p>
      {tierNames.map(([tier, name]) => <section key={tier} className="nx-proof" aria-labelledby={'t' + tier}>
        <h2 id={'t' + tier}>{name}</h2>
        <ul className="nx-later">{programmes.filter(p => p.tier === tier).map(p => <li key={p.code}>
          <small className="nx-status">Planned · {p.code}</small>
          <strong><a href={'/school/programmes/' + p.slug}>{p.title}</a></strong>
          <span>{p.duration} · {hoursLabel(p.hours).split(':')[0]}</span>
        </li>)}</ul>
      </section>)}
    </div></main><EducationFooter /></>;
}
