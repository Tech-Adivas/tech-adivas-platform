import {FolderKanban, Award, Mic, FileText, Search} from 'lucide-react';
import {courseArt} from '@/app/course-art';

export type Benefit = {id: string; icon: 'portfolio' | 'passport' | 'interview' | 'resume' | 'jobs'; title: string; body: string};
const ICONS = {portfolio: FolderKanban, passport: Award, interview: Mic, resume: FileText, jobs: Search};
/** A small decorative illustration for the two large tiles (the same flat set as the course pages). */
const ART: Partial<Record<Benefit['icon'], string>> = {portfolio: 'ai-content-design', passport: 'ai-productivity'};

/** The five benefits as a bento grid: two large tiles, then three medium ones. Plain text only (the owner's copy); each tile has its own accent colour (data-c, see school-art.css). */
export function BenefitCards({items}: {items: Benefit[]}) {
  return <ol className="cr-bento">{items.map((b, i) => {
    const Icon = ICONS[b.icon], art = ART[b.icon];
    return <li key={b.id} className={'cr-tile ' + (i < 2 ? 'cr-big' : 'cr-mid')} data-c={i + 1}>
      <article>
        <div className="cr-tile-top"><span className="cr-ico2" aria-hidden="true"><Icon size={i < 2 ? 30 : 26} strokeWidth={2} /></span><span className="cr-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span></div>
        <h3>{b.title}</h3>
        <p>{b.body}</p>
        {art && courseArt(art, 'cr-art')}
      </article>
    </li>;
  })}</ol>;
}
