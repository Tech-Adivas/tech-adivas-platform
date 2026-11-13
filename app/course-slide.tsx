import {ArrowRight} from 'lucide-react';
import {courseById, durationLabel, levelLabel} from '@/lib/taxonomy';

/** A hero slide for one course, in the same dark card as the flagship programme: a one-line description and real facts from the course data. No outcome figures, no fee. Kept short: every slide is in the page, and the home page stays concise. */
export function CourseSlide({id, tag, chip, blurb}: {id: string; tag: string; chip?: string; blurb: string}) {
  const c = courseById(id);
  if (!c) return null;
  return <aside className="ui-spot" aria-labelledby={'ui-spot-' + id}>
    <div className="ui-spot__top"><span className="ui-spot__tag">{tag}</span>{chip && <span className="ui-spot__soon">{chip}</span>}</div>
    <h2 id={'ui-spot-' + id}>{c.title}</h2>
    <p className="ui-spot__sub">{blurb}</p>
    <ul className="ui-spot__pills" aria-label="Course facts"><li>{durationLabel(c.weeks)}</li><li>{c.hours} training hours</li><li>{levelLabel(c.level)}</li></ul>
    <div className="ui-spot__cta"><a className="ui-btn ui-spot__main" href={'/school/courses/' + id}>View course <ArrowRight size={17} aria-hidden="true" /></a></div>
  </aside>;
}
