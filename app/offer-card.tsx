import {offerView} from '@/lib/fee-explorer';

/**
 * A small card for one approved offer that is in date (lib/commercial-public.ts). It states what the offer is, who may use it, how long it is valid and links to the full terms.
 * No countdown and no urgency wording. Shown on the fee explorer; the course page fee block can render the same component with the offers for that course.
 */
export function OfferCard({offer}: {offer: ReturnType<typeof offerView>}) {
  return <aside className="fx-offer" data-offer={offer.id} aria-label={'Offer: ' + offer.title}>
    <p><strong>{offer.title}</strong></p>
    {offer.headline && <p>{offer.headline}</p>}
    {offer.eligibility && <p>Who it is for: {offer.eligibility}</p>}
    {offer.validity && <p className="fx-note">{offer.validity}</p>}
    <p><a href={offer.href}>Terms apply</a></p>
  </aside>;
}
