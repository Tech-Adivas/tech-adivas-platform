import {CourseCatalogue} from '@/app/catalogue';
import {publicCourses as courses} from '@/lib/taxonomy';
import {loadCourseContent} from '@/lib/course-content-server';
import {suitsSchool} from '@/lib/path-finder';
import {pageMeta, courseListLd, breadcrumbLd} from '@/lib/seo';
import {JsonLd} from '@/app/json-ld';
import {publicFees} from '@/lib/public-fees';
import {publicOpenBatches} from '@/lib/public-batches';
import {publicCommercial} from '@/lib/commercial-public';
import {FeeExplorer} from '@/app/fee-explorer';
export const revalidate = 120;
export const metadata = pageMeta({title: 'AI & full-stack courses in Madurai: full course list', description: 'All ADIVAS programmes in Madurai: AI, generative AI, data analytics, full-stack development and cloud engineering, each ending in a portfolio project.', absoluteTitle: true, path: '/school/courses'});
/** Who each programme is written for, from its course content (school, college, professional). Used by the audience filter. */
export default async function Page(){// School is offered only where the course content lists school learners AND the finder's school rule allows it (course audience data is broad and under review).
const tiers=Object.fromEntries(courses.map(c=>[c.id,[...new Set((loadCourseContent(c.id)?.audiences??[]).map(a=>a.tier))].filter(t=>t!=='school'||suitsSchool(c))]));const fees=await publicFees(),batches=await publicOpenBatches(),commercial=await publicCommercial();return <><JsonLd data={[courseListLd(courses.map(c=>({name:c.title,id:c.id}))),breadcrumbLd([{name:'ADIVAS',path:'/school'},{name:'Courses',path:'/school/courses'}])]}/><CourseCatalogue tiers={tiers} fees={fees} extra={<FeeExplorer courses={courses.map(c=>({id:c.id,title:c.title,weeks:c.weeks}))} fees={fees} batches={batches} commercial={commercial}/>}/></>;}
