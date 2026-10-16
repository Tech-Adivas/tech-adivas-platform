import {SchoolHome} from '@/app/school-home';
import {pageMeta} from '@/lib/seo';
import {JsonLd} from '../json-ld';
import {schoolLd, websiteLd} from '@/lib/seo';
export const metadata = pageMeta({title: 'Technology courses in Madurai | ADIVAS School', description: 'Technology programmes for school students, college students and working professionals in Madurai, with labs and verifiable certificates.', path: '/school', absoluteTitle: true});
export default async function Page() { return <><JsonLd data={[schoolLd(), websiteLd('ADIVAS School of Future Technologies', '/school')]} /><SchoolHome /></>; }
