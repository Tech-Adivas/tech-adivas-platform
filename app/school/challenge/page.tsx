import type {Metadata} from 'next';
import {ChallengeClient} from '@/app/challenge-client';
import {EducationHeader, EducationFooter} from '@/app/education';
import {subjects} from '@/lib/taxonomy';
import {pageMeta} from '@/lib/seo';
import {contentProvider} from '@/lib/content-store';
import {offeredSubjects, subjectAvailable} from '@/lib/challenge';

export const metadata = pageMeta({title: 'Free Skill Challenge', description: 'Fifteen practical questions at your level in an area you are curious about, with an explained learning roadmap. Tamil is available for school students.', path: '/school/challenge'});

export default async function Page() {
  const provide = await contentProvider(), offered = subjects.filter(s => offeredSubjects().includes(s.id) && (['school', 'college', 'professional'] as const).some(t => subjectAvailable(s.id, t, provide))), schoolUnavailable = offered.filter(s => !subjectAvailable(s.id, 'school', provide)).map(s => s.id);
  return <><EducationHeader /><main id="main" className="cx-page" data-accent="coral"><div className="container cx-wrap"><ChallengeClient subjects={offered.map(s => ({id: s.id, label: s.label, goal: s.goal}))} schoolUnavailable={schoolUnavailable} unavailable={{college: offered.filter(s => !subjectAvailable(s.id, 'college', provide)).map(s => s.id), working: offered.filter(s => !subjectAvailable(s.id, 'professional', provide)).map(s => s.id)}} /></div></main><EducationFooter /></>;
}
