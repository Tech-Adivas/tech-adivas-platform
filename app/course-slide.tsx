import {ArrowRight} from 'lucide-react';
import {courseById, durationLabel, levelLabel} from '@/lib/taxonomy';

/** A hero slide for one course, in the same dark card as the flagship programme: a one-line description and real facts from the course data. Short module names like the programme card; no outcome figures, no fee. */
export function CourseSlide({id, tag, chip, blurb, modules}: {id: string; tag: string; chip?: string; blurb: string; modules?: string[]}) {
  const c = courseById(id);
  if (!c) return null;
  return <aside className="ui-spot" aria-labelledby={'ui-spot-' + id}>
    <div className="ui-spot__top"><span className="ui-spot__tag">{tag}</span>{chip && <span className="ui-spot__soon">{chip}</span>}</div>
    <h2 id={'ui-spot-' + id}>{c.title}</h2>
    <p className="ui-spot__sub">{blurb}</p>
    <ul className="ui-spot__pills" aria-label="Course facts"><li>{durationLabel(c.weeks)}</li><li>{c.hours} training hours</li><li>{levelLabel(c.level)}</li></ul>
    {modules && <ol className="ui-spot__mods" aria-label={modules.length + ' modules'}>{modules.map((m, i) => <li key={m}><b>{String(i + 1).padStart(2, '0')}</b>{m}</li>)}</ol>}
    <div className="ui-spot__cta"><a className="ui-btn ui-spot__main" href={'/school/courses/' + id}>View course <ArrowRight size={17} aria-hidden="true" /></a></div>
  </aside>;
}
