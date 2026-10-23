import {publicCommercial} from '@/lib/commercial-public';
import {offersFor, offerView, paymentView, planViews, validityText} from '@/lib/fee-explorer';
import {OfferCard} from './offer-card';

/** The commercial part of a course page's fee block: approved payment methods (or the counsellor line), approved instalment plans and approved offers for this course. Nothing is invented: each part appears only when management entered it and a second person approved it. */
export async function CourseOffers({courseId, fee}: {courseId: string; fee?: number | null}) {
  const cm = await publicCommercial();
  const pay = paymentView(cm.methods), plans = planViews(cm.plans, courseId, fee), offers = offersFor(cm.offers, courseId);
  return <>
    <div className="fx-field"><p className="fx-note">{pay.text}</p>{pay.listed && <ul className="fx-list">{pay.items.map(m => <li key={m.id}><strong>{m.label}</strong>{m.instructions ? '. ' + m.instructions : ''}</li>)}</ul>}</div>
    {plans.length > 0 && <div className="fx-plans" data-plans="yes"><h4>Instalment plans</h4>{plans.map(p => <div key={p.id} className="fx-plan"><p><strong>{p.name}</strong>. {p.count}.</p>
      {p.schedule && <p>Schedule: {p.schedule}</p>}{p.downPayment && <p>Down payment: {p.downPayment}</p>}{p.charges && <p>Charges: {p.charges}</p>}
      <p>{p.payableText}</p>{p.validTo ? <p className="fx-note">{validityText(null, p.validTo)}</p> : null}</div>)}</div>}
    {offers.length > 0 && <div className="fx-offers">{offers.map(o => <OfferCard key={o.id} offer={offerView(o)} />)}</div>}
  </>;
}
