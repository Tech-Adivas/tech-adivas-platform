import {EducationHeader, EducationFooter} from '@/app/education';
import {DiagnosticFunnel} from '@/app/diagnostic-funnel';
import {subjects} from '@/lib/taxonomy';
import {pageMeta} from '@/lib/seo';
import {contentProvider} from '@/lib/content-store';
import {offeredSubjects, subjectAvailable} from '@/lib/challenge';
export const metadata = pageMeta({title: 'Free diagnostic and starting roadmap', description: 'Fifteen practical questions at your level. Verify your email to unlock a personal starting roadmap and a seat request for a Saturday debugging clinic.', path: '/school/diagnostic'});
export default async function Page() {
  const provide = await contentProvider(), offered = subjects.filter(s => offeredSubjects().includes(s.id) && (['school', 'college', 'professional'] as const).some(t => subjectAvailable(s.id, t, provide)));
  return <><EducationHeader /><main id="main" className="nx"><div className="nx-wrap"><DiagnosticFunnel subjects={offered.map(s => ({id: s.id, label: s.label, goal: s.goal}))} unavailable={{school: offered.filter(s => !subjectAvailable(s.id, 'school', provide)).map(s => s.id), college: offered.filter(s => !subjectAvailable(s.id, 'college', provide)).map(s => s.id), working: offered.filter(s => !subjectAvailable(s.id, 'professional', provide)).map(s => s.id)}} /></div></main><EducationFooter /></>;
}
