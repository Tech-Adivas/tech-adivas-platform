import {pageMeta} from '@/lib/seo';
import {tierNames, hoursLabel} from '@/lib/programmes';
import {liveProgrammes} from '@/lib/programmes-live';
import {syllabi} from '@/lib/programme-syllabus';
import {ProgrammeCatalogue} from '@/app/programme-catalogue';
import '@/app/styles/ui.css';
export const metadata = pageMeta({title: 'Planned programmes', description: 'Planned ADIVAS programmes in four pathways, each ending in a working capstone you present and defend.', path: '/school/programmes', noindex: true});

const status = (code: string) => { const s = syllabi[code]; return s ? (s.draft ? 'Draft syllabus' : 'Syllabus reviewed') : 'Outline'; };
const cohort = (cap: string) => { const m = cap.match(/^\d+/); return m ? 'Up to ' + m[0] : 'Small cohort'; };

export default async function Page() {
  const programmes = await liveProgrammes();
  const rows = programmes.map(p => ({code: p.code, slug: p.slug, title: p.title, tier: p.tier, tierName: p.tierName, audience: p.audience, duration: p.duration, hours: hoursLabel(p.hours).split(':')[0], status: status(p.code)}));
  return <ProgrammeCatalogue rows={rows} tiers={tierNames} />;
}
