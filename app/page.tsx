import './styles/for-corporate.css';
import {CorpHome} from './corp';
import {JsonLd} from './json-ld';
import {organizationLd, pageMeta, websiteLd} from '@/lib/seo';

export const metadata = pageMeta({title: 'Enterprise software, AI & cloud engineering | Tech Adivas', description: 'Enterprise software, applied AI and cloud engineering from Tech Adivas in Madurai: governed delivery, security by design and clear architecture.', path: '/', absoluteTitle: true});
export default function Page(){return <><JsonLd data={[organizationLd(), websiteLd('Tech Adivas')]}/><CorpHome/></>;}
