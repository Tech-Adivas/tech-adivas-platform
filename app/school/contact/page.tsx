import {Contact} from '@/app/components';
import {pageMeta, schoolContactLd} from '@/lib/seo';
import {JsonLd} from '@/app/json-ld';
import {publicCourses} from '@/lib/taxonomy';
import {publicFees} from '@/lib/public-fees';
import {publicOpenBatches} from '@/lib/public-batches';
import {publicCommercial} from '@/lib/commercial-public';
import {FeeExplorer} from '@/app/fee-explorer';
export const revalidate = 120;
export const metadata = pageMeta({title: 'Speak to a counsellor: courses, fees and batches in Madurai', description: 'Tell us what you want to learn. An ADIVAS counsellor will help you choose a programme and explain fees, batches and timings. Anna Nagar, Madurai.', path: '/school/contact'});
export default async function Page(){const fees=await publicFees(),batches=await publicOpenBatches(),commercial=await publicCommercial();return <><JsonLd data={schoolContactLd()}/><Contact education><FeeExplorer id="fee-explorer" courses={publicCourses.map(c=>({id:c.id,title:c.title,weeks:c.weeks}))} fees={fees} batches={batches} commercial={commercial}/></Contact></>;}
