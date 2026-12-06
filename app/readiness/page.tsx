import '../styles/for-corporate.css';
import type {Metadata} from 'next';
import {Footer, Header} from '../corp-chrome';
import {ReadinessClient} from '../readiness-client';
import {pageMeta,webPageLd} from '@/lib/seo';
import {JsonLd} from '../json-ld';

export const metadata = pageMeta({title: 'AI & cloud readiness assessment', description: 'Twelve questions on strategy, data, architecture and governance give an indicative AI and cloud readiness view with practical next steps. Free and private.', path: '/readiness'});

export default function Page() {
  return <>
    <JsonLd data={webPageLd('AI and cloud readiness assessment','/readiness')}/>
    <Header />
    <main id="main" className="cp">
      <section className="cp-page-hero"><div className="cp-wrap">
        <span className="cp-eyebrow">Complimentary assessment</span>
        <h1>AI &amp; cloud readiness, <em>in five minutes.</em></h1>
        <p>Twelve questions across strategy, data, architecture and governance. You get an indicative readiness view and practical next steps. Nothing is stored unless you ask us to follow up.</p>
      </div></section>
      <section className="cp-section"><div className="cp-wrap"><ReadinessClient /></div></section>
    </main>
    <Footer />
  </>;
}
