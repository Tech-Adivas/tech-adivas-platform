import {GST_APPLIES} from '@/lib/fee-format';
import {notFound} from 'next/navigation';
import {EducationHeader, EducationFooter} from '@/app/education';
import '@/app/styles/ui.css';
import {WhatsAppCta} from '@/app/whatsapp-cta';
import {pageMeta} from '@/lib/seo';
import {publicOffer} from '@/lib/commercial-public';
import {offerView} from '@/lib/fee-explorer';
import {publicCourses} from '@/lib/taxonomy';

export const dynamic = 'force-dynamic';   // an offer is public only while it is approved and in date
export async function generateMetadata({params}: {params: Promise<{id: string}>}) {
  const {id} = await params, o = await publicOffer(id);
  return o ? pageMeta({title: o.title, description: `${o.title}: terms, eligibility, validity and refund policy.`, path: '/school/offers/' + o.id}) : {robots: {index: false, follow: false}};
}

/** One approved offer, in plain words. A draft, proposed, retired, out-of-date or unknown offer is a 404. */
export default async function OfferPage({params}: {params: Promise<{id: string}>}) {
  const {id} = await params, o = await publicOffer(id);
  if (!o) notFound();
  const v = offerView(o), titles = o.courseIds.map(c => publicCourses.find(x => x.id === c)?.title).filter(Boolean);
  return <>
    <EducationHeader />
    <main id="main" className="ui"><header className="ui-phero"><div className="ui-phero__in">
      <ol className="ui-crumbs" aria-label="Breadcrumb"><li><a href="/school">ADIVAS</a></li><li><a href="/school/courses">Courses</a></li><li aria-current="page">{o.title}</li></ol>
      <p className="ui-eyebrow">Offer</p>
      <h1>{o.title}</h1>
    </div></header><div className="ui-wrap">
      
      {v.headline && <p className="ui-lede">{v.headline}.</p>}
      <dl className="ui-facts">
        {o.eligibility && <div><dt>Who it is for</dt><dd>{o.eligibility}</dd></div>}
        <div><dt>Courses</dt><dd>{titles.length ? titles.join(', ') : 'All school courses'}</dd></div>
        {v.validity && <div><dt>Validity</dt><dd>{v.validity}</dd></div>}
        {o.quantity !== null && <div><dt>Places</dt><dd>{o.quantity}</dd></div>}
        <div><dt>Combined with other offers</dt><dd>{o.stackable ? 'Yes' : 'No'}</dd></div>
      </dl>
      {o.terms && <section aria-labelledby="of-terms"><h2 id="of-terms">Terms</h2><p style={{whiteSpace: 'pre-line'}}>{o.terms}</p></section>}
      {o.refundPolicy && <section aria-labelledby="of-refund"><h2 id="of-refund">Refund policy</h2><p style={{whiteSpace: 'pre-line'}}>{o.refundPolicy}</p></section>}
      {GST_APPLIES && <p className="ui-hint">GST as applicable is added.</p>}
      <div className="ui-actions"><WhatsAppCta kind="offer" offer={o.title} label="Enquire on WhatsApp" /></div>
    </div></main>
    <EducationFooter />
  </>;
}
