import './styles/for-corporate.css';
import {CorpHome} from './corp';
import {JsonLd} from './json-ld';
import {organizationLd, pageMeta, websiteLd} from '@/lib/seo';

export const metadata = pageMeta({title: 'AI, digital transformation & automation | Tech Adivas', description: 'AI agents, generative AI, document and workflow automation, RPA, ERP and CRM, data, cloud and cybersecurity from Tech Adivas, Madurai.', path: '/', absoluteTitle: true});
export default function Page(){return <><JsonLd data={[organizationLd(), websiteLd('Tech Adivas')]}/><CorpHome/></>;}
