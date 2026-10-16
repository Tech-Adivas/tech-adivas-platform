import {MapPin, MessageCircle, Phone} from 'lucide-react';
import {CONTACT_PHONE, CONTACT_PHONE_LABEL, MAPS_HREF, whatsappHref} from '@/lib/site';

/** Call, WhatsApp and Directions. `bar` is the sticky strip shown at the bottom of public pages on phones; otherwise a row of buttons. */
export function QuickContact({bar = false}: {bar?: boolean}) {
  return <nav className={bar ? 'qc-bar' : 'qc-row'} aria-label="Contact ADIVAS">
    <a href={`tel:${CONTACT_PHONE}`}><Phone size={18} aria-hidden="true" /><span>{bar ? 'Call' : `Call ${CONTACT_PHONE_LABEL}`}</span></a>
    <a href={whatsappHref()} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} aria-hidden="true" /><span>WhatsApp</span></a>
    <a href={MAPS_HREF} target="_blank" rel="noopener noreferrer"><MapPin size={18} aria-hidden="true" /><span>Directions</span></a>
  </nav>;
}
