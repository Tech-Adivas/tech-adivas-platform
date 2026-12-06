import '../styles/for-corporate.css';
import {CorpServices, practices} from '../corp';
import {pageMeta} from '@/lib/seo';
import {JsonLd} from '../json-ld';
import {breadcrumbLd, servicesLd} from '@/lib/seo';
export const metadata = pageMeta({title: 'AI, automation & digital engineering services', description: 'Generative AI and agents, document and workflow automation, RPA, custom software, ERP and CRM, data and BI, cloud and DevOps, and cybersecurity.', path: '/services'});
export default function Page(){return <><JsonLd data={[breadcrumbLd([{name: 'Tech Adivas', path: '/'}, {name: 'Services', path: '/services'}]), servicesLd(practices.map(p => ({name: p.name, description: p.text, path: '/services#' + p.id})))]}/><CorpServices/></>;}
