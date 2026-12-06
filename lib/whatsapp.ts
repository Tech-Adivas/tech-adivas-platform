import {whatsappHref} from './site';

/**
 * One place for every "ask ADIVAS on WhatsApp" message on the school site (hero, course page, Find my course result, workshop, fee, counselling).
 * The visitor taps a link and WhatsApp opens with the text already typed; nothing is asked or sent before that, and the text carries no personal data
 * (no name, phone or email: only the course or interest the visitor chose). The number is the institute's published number (lib/site.ts).
 */
export type WaKind = 'hero' | 'course' | 'path' | 'workshop' | 'fee' | 'counselling' | 'sticky' | 'offer';
export type WaOptions = {kind: WaKind; /** Course title as shown on the site. */ course?: string; /** Interest label chosen in Find my course. */ interest?: string; /** Learning mode label chosen in the fee explorer (fee kind only). */ mode?: string; /** Instalment plan chosen in the fee explorer. Added only when chosen. */ plan?: string; /** Offer chosen, or the offer being asked about (kind offer). */ offer?: string};

/** "Python Full Stack - Django and React" becomes "Python Full Stack": the part before " - ", trimmed and length-limited, with control characters removed. */
export const shortCourseName = (title: string | undefined | null) => String(title ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').split(' - ')[0].replace(/\s+/g, ' ').trim().slice(0, 80);

export function waMessage({kind, course, interest, mode, plan, offer}: WaOptions): string {
  const c = shortCourseName(course), i = shortCourseName(interest), m = shortCourseName(mode), pl = shortCourseName(plan), of = shortCourseName(offer);
  switch (kind) {
    case 'course': return c ? `Hi ADIVAS, I am interested in ${c}. Please share the syllabus, total fees, batch timings and admission details.` : waMessage({kind: 'hero'});
    case 'path': return `Hi ADIVAS, I tried Find my course${i ? ` and I am interested in ${i}` : ''}${c ? `, especially ${c}` : ''}. Please share my personalised course plan, fees and next batch details.`;
    case 'workshop': return `Hi ADIVAS, I would like to know about the next workshop${c ? ` on ${c}` : ''}. Please share the date, timing and how to join.`;
    case 'fee': return (c ? `Hi ADIVAS, I am interested in ${c}${m ? ` through ${m}` : ''}. Please share the complete fee breakdown, syllabus, batch timings and available payment options.` : 'Hi ADIVAS, please share the course fees, what they include, batch timings and available payment options.')
      + (pl ? ` I am asking about the ${pl} instalment plan.` : '') + (of ? ` I am asking about the ${of} offer.` : '');
    case 'offer': return `Hi ADIVAS, I would like to know about ${of || 'your current offer'}${c ? ` for ${c}` : ''}. Please share the eligibility, terms and how to apply.`;
    case 'counselling': return `Hi ADIVAS, I would like to speak to a counsellor about choosing the right course${i ? ` in ${i}` : ''}.`;
    case 'hero': case 'sticky': default: return c ? waMessage({kind: 'course', course: c}) : 'Hi ADIVAS, I would like to know the course fees, syllabus and next batch details.';
  }
}
/** The wa.me link with the message correctly encoded. */
export const waHref = (o: WaOptions) => whatsappHref(waMessage(o));

/** The tracked event for each kind (see lib/cro-events.ts for how it is stored). A WhatsApp click is a click, not a lead. */
export const waEvent = (k: WaKind) => ({hero: 'hero_whatsapp_click', sticky: 'sticky_whatsapp_click', course: 'course_whatsapp_click', path: 'path_whatsapp_click', counselling: 'counselling_request_click', workshop: 'whatsapp_click', fee: 'fee_whatsapp_click', offer: 'offer_whatsapp_click'} as const)[k];
