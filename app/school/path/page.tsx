import {EducationHeader, EducationFooter} from '@/app/education';
import {PathFinder, type Detail} from '@/app/path-finder-client';
import {courses, subjects} from '@/lib/taxonomy';
import {contentProvider} from '@/lib/content-store';
import {pageMeta} from '@/lib/seo';

export const metadata = pageMeta({title: 'Discover Your Learning Path', description: 'Tell us your level, interests and how long you want to study. Get explained suggestions: what you will learn, what you will build, what to know first and what to study next.', path: '/school/path'});

const short = (s: string, n: number) => { const first = s.split(/(?<=[.!?])\s/)[0]; return (first.length <= n ? first : first.slice(0, n - 1).trimEnd() + '…'); };

export default async function Page() {
  const provide = await contentProvider(), details: Record<string, Detail> = {};
  for (const c of courses) {
    const x = provide(c.id); if (!x) continue;
    details[c.id] = {
      learn: x.outcomes.slice(0, 3).map(o => short(o.text, 140)),
      build: x.projects[0] ? short(x.projects[0].expectedOutput || x.projects[0].title, 170) : '',
      before: x.prerequisites[0] ? short(x.prerequisites[0], 140) : '',
      assessed: x.assessmentBlueprint.rubric.map(r => `${r.criterion} ${r.weight}%`).join(' · '),
    };
  }
  return <><EducationHeader /><main id="main" className="cx-page"><div className="cx-wrap">
    <p className="cx-eyebrow">Discover your learning path</p>
    <h1>Find where to start.</h1>
    <p className="cx-lead">Answer what you can. Up to three suggestions update as you go, each with the reasons. You do not need to give your name or contact details to see them. Your answers stay in this page's address, so you can reload or share it; nothing is stored on our side unless you choose to ask a counsellor.</p>
    <PathFinder courses={courses.map(c => c.id)} details={details} subjects={subjects.map(s => ({id: s.id, label: s.label}))} />
  </div></main><EducationFooter /></>;
}
