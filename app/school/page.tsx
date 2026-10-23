import {SchoolHome} from '@/app/school-home';
import {pageMeta} from '@/lib/seo';
import {JsonLd} from '../json-ld';
import {schoolLd, websiteLd} from '@/lib/seo';
export const revalidate = 120;
export const metadata = pageMeta({title: 'AI & Full-Stack Engineering Courses in Madurai | ADIVAS', description: 'Advanced AI and full-stack engineering courses in Madurai. Learn, practise, pass a checkpoint and build a portfolio project. Institute certificate.', path: '/school', absoluteTitle: true});
export default async function Page() { return <><JsonLd data={[schoolLd(), websiteLd('ADIVAS School of Future Technologies', '/school')]} /><SchoolHome /></>; }
