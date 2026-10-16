import {CourseCatalogue} from '@/app/catalogue';
import {pageMeta} from '@/lib/seo';
export const metadata = pageMeta({title: 'Course catalogue', description: 'Browse ADIVAS technology programmes by type, subject, level and duration: Beginner courses, diplomas, professional certificates and career accelerators.', path: '/school/courses'});
export default function Page(){return <CourseCatalogue/>;}
