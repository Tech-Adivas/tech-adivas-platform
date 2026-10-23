import {publicCommercial} from '@/lib/commercial-public';
import {offersFor, offerView} from '@/lib/fee-explorer';
import {OfferCard} from './offer-card';

/** Approved, in-date offers for one course, for the fee block of a course page. Renders nothing when there are none. */
export async function CourseOffers({courseId}: {courseId: string}) {
  const offers = offersFor((await publicCommercial()).offers, courseId);
  return offers.length ? <div className="fx-offers">{offers.map(o => <OfferCard key={o.id} offer={offerView(o)} />)}</div> : null;
}
