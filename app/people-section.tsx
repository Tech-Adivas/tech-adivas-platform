import {centrePhotos, trainers} from '@/lib/people';
import {courses} from '@/lib/taxonomy';

/** Trainers and the Madurai centre. Renders nothing until real, consented profiles and photos are added in lib/people.ts. */
export function PeopleSection() {
  if (!trainers.length && !centrePhotos.length) return null;
  const title = (id: string) => courses.find(c => c.id === id)?.title ?? id;
  return <section className="sh-sec" aria-labelledby="sh-people"><div className="sh-wrap">
    <p className="sh-eyebrow">Trainers and centre</p>
    <h2 id="sh-people">Who teaches you, and where.</h2>
    {trainers.length > 0 && <ul className="sh-trainers">{trainers.map(t => <li key={t.name}><img src={t.photo} alt="" width={96} height={96} loading="lazy" /><div><b>{t.name}</b><span>{t.role}</span><p>{t.summary}</p><small>Teaches: {t.teaches.map(title).join(', ')}</small></div></li>)}</ul>}
    {centrePhotos.length > 0 && <ul className="sh-centre">{centrePhotos.map(p => <li key={p.src}><img src={p.src} alt={p.alt} loading="lazy" /></li>)}</ul>}
  </div></section>;
}
