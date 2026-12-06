import {SchoolHome} from '@/app/school-home';
import {pageMeta} from '@/lib/seo';
import {JsonLd} from '../json-ld';
import {schoolLd, websiteLd} from '@/lib/seo';
export const revalidate = 120;
export const metadata = pageMeta({title: 'Applied AI & Software Engineering School in Madurai | ADIVAS', description: 'Hands-on programmes in applied AI and software engineering in Anna Nagar, Madurai. Small cohorts, admission by diagnostic, and working systems you build.', path: '/school', absoluteTitle: true});
export default async function Page() { return <><JsonLd data={[schoolLd(), websiteLd('ADIVAS School of Future Technologies', '/school')]} /><SchoolHome /></>; }
