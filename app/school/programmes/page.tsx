import {pageMeta} from '@/lib/seo';
import {listedProgrammes as programmes, tierNames, hoursLabel} from '@/lib/programmes';
import {syllabi} from '@/lib/programme-syllabus';
import {ProgrammeCatalogue} from '@/app/programme-catalogue';
import '@/app/styles/ui.css';
export const metadata = pageMeta({title: 'Planned programmes', description: 'Planned ADIVAS programmes in four pathways, each ending in a working capstone you present and defend.', path: '/school/programmes', noindex: true});

const status = (code: string) => { const s = syllabi[code]; return s ? (s.draft ? 'Draft syllabus' : 'Syllabus reviewed') : 'Outline'; };
const cohort = (cap: string) => { const m = cap.match(/^\d+/); return m ? 'Up to ' + m[0] : 'Small cohort'; };

export default function Page() {
  const rows = programmes.map(p => ({code: p.code, slug: p.slug, title: p.title, tier: p.tier, tierName: p.tierName, audience: p.audience, duration: p.duration, hours: hoursLabel(p.hours).split(':')[0], fee: p.fee, status: status(p.code)}));
  return <ProgrammeCatalogue rows={rows} tiers={tierNames} />;
}
