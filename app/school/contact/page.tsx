import {Contact} from '@/app/components';
import {pageMeta, schoolContactLd} from '@/lib/seo';
import {JsonLd} from '@/app/json-ld';
export const revalidate = 120;
export const metadata = pageMeta({title: 'Speak to a counsellor: courses, fees and batches in Madurai', description: 'Tell us what you want to learn. An ADIVAS counsellor will help you choose a programme and explain fees, batches and timings. Anna Nagar, Madurai.', path: '/school/contact'});
export default function Page(){return <><JsonLd data={schoolContactLd()}/><Contact education/></>;}
