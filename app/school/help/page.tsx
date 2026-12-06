import {EducationHeader, EducationFooter} from '@/app/education';
import {AskAdivas} from '@/app/ask-adivas';
import {breadcrumbLd, pageMeta} from '@/lib/seo';
import {JsonLd} from '@/app/json-ld';
import '@/app/styles/ui.css';

export const metadata = pageMeta({title: 'Help: ask a question or check a job advert', description: 'Ask ADIVAS answers questions about joining from this site and checks which skills in a job advert our courses teach. A counsellor confirms anything important.', path: '/school/help'});

export default function Page() {
  return <><EducationHeader /><main id="main" className="ui"><header className="ui-phero"><div className="ui-phero__in">
      <ol className="ui-crumbs" aria-label="Breadcrumb"><li><a href="/school">ADIVAS</a></li><li aria-current="page">Help</li></ol>
    <h1>Ask a question.</h1>
    <p className="ui-lede">Ask about joining, or paste a job advert to see which of its skills our courses teach.</p>
    </div></header><div className="ui-wrap">
    <JsonLd data={breadcrumbLd([{name: 'School', path: '/school'}, {name: 'Help', path: '/school/help'}])} />
    
    <AskAdivas />
  </div></main><EducationFooter /></>;
}
