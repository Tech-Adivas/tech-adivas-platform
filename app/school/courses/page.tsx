import {CourseCatalogue} from '@/app/catalogue';
import {courses} from '@/lib/taxonomy';
import {loadCourseContent} from '@/lib/course-content-server';
import {suitsSchool} from '@/lib/path-finder';
import {pageMeta} from '@/lib/seo';
export const metadata = pageMeta({title: 'Course catalogue', description: 'Browse ADIVAS technology programmes by type, subject, level and duration: Beginner courses, diplomas, professional certificates and career accelerators.', path: '/school/courses'});
/** Who each programme is written for, from its course content (school, college, professional). Used by the audience filter. */
export default function Page(){// School is offered only where the course content lists school learners AND the finder's school rule allows it (course audience data is broad and under review).
const tiers=Object.fromEntries(courses.map(c=>[c.id,[...new Set((loadCourseContent(c.id)?.audiences??[]).map(a=>a.tier))].filter(t=>t!=='school'||suitsSchool(c))]));return <CourseCatalogue tiers={tiers}/>;}
