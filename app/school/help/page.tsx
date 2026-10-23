import {EducationHeader, EducationFooter} from '@/app/education';
import {AskAdivas} from '@/app/ask-adivas';
import {breadcrumbLd, pageMeta} from '@/lib/seo';
import {JsonLd} from '@/app/json-ld';

export const metadata = pageMeta({title: 'Help: ask a question or check a job advert', description: 'Ask ADIVAS answers questions about joining from this website, and can check which skills in a job advert our courses teach. A counsellor confirms anything important.', path: '/school/help'});

export default function Page() {
  return <><EducationHeader /><main id="main" className="cx-page" data-accent="blue"><div className="container cx-wrap">
    <JsonLd data={breadcrumbLd([{name: 'School', path: '/school'}, {name: 'Help', path: '/school/help'}])} />
    <p className="cx-eyebrow">Help</p>
    <h1>Ask a question.</h1>
    <p className="cx-lead">Ask about joining, or paste a job advert to see which of its skills our courses teach.</p>
    <AskAdivas />
  </div></main><EducationFooter /></>;
}
