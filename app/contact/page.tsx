import '../styles/for-corporate.css';
import {Contact} from '../components';
import {pageMeta} from '@/lib/seo';
import {JsonLd} from '../json-ld';
import {contactLd} from '@/lib/seo';
export const metadata = pageMeta({title: 'Contact Tech Adivas', description: 'Describe your business challenge and a senior member of the Tech Adivas team will respond. Office in Anna Nagar, Madurai, Tamil Nadu.', path: '/contact'});
export default function Page(){return <><JsonLd data={contactLd()}/><Contact/></>;}
