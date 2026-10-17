import '../styles/for-corporate.css';
import {CorpServices} from '../corp';
import {pageMeta} from '@/lib/seo';
import {JsonLd} from '../json-ld';
import {breadcrumbLd, servicesLd} from '@/lib/seo';
export const metadata = pageMeta({title: 'Enterprise software, AI & cloud services', description: 'Enterprise software, platforms and integrations, applied AI, and cloud and DevOps modernisation, delivered with governance and security by design.', path: '/services'});
export default function Page(){return <><JsonLd data={[breadcrumbLd([{name: 'Tech Adivas', path: '/'}, {name: 'Services', path: '/services'}]), servicesLd([{name: 'Enterprise software engineering', description: 'Custom applications, architecture and modernisation for core business systems.', path: '/services#software'}, {name: 'Platforms and integrations', description: 'Portals, APIs and ERP, CRM and vendor integrations.', path: '/services#integrations'}, {name: 'Applied AI and automation', description: 'Governed AI workflows with evaluation, human review and cost monitoring.', path: '/services#ai'}, {name: 'Cloud, DevOps and modernisation', description: 'Cloud assessment, migration planning, release automation and observability.', path: '/services#cloud'}])]}/><CorpServices/></>;}
