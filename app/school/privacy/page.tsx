import {EducationHeader,EducationFooter} from '@/app/education';
import {pageMeta} from '@/lib/seo';
import {PrivacyBody} from '@/app/privacy-content';
export const metadata = pageMeta({title: 'Learner and parent privacy notice', description: 'How ADIVAS handles learner and parent information: what we collect, who can see it and how to ask for changes.', path: '/school/privacy'});
export default function Page(){return <><EducationHeader/><PrivacyBody/><EducationFooter/></>;}
