import type {Metadata} from 'next';
import {siteBase, ADDRESS} from './seo';
import {TCPS_SITE, type tcpsCourses} from './sites';
import {OPENING_HOURS} from './site';

type C = (typeof tcpsCourses)[number];
const abs = (p: string) => siteBase() + p;

/** Page metadata for every TCPS page: a canonical address on the TCPS host (home is '/', never '/tcps'), TCPS share card and site name, nothing from the school site. */
const TITLE_SUFFIX = ' · TCPS Anna Nagar', TITLE_MAX = 60;
/** Search results cut a title near 60 characters. Keep the site suffix when the whole title fits; otherwise drop the suffix, and shorten at a word boundary only as a last resort. */
export function tcpsTitle(title: string): {absolute: string} | string {
  if (title.length + TITLE_SUFFIX.length <= TITLE_MAX) return title;
  if (title.length <= TITLE_MAX) return {absolute: title};
  const cut = title.slice(0, TITLE_MAX - 1).replace(/\s+\S*$/, '').replace(/[\s,:;|·-]+$/, '');
  return {absolute: cut + '…'};
}

export function tcpsMeta({title, description, path, absolute = false}: {title: string; description: string; path: string; absolute?: boolean}): Metadata {
  const url = abs(path === '/tcps' ? '/' : path);
  return {
    title: absolute ? {absolute: title} : tcpsTitle(title), description, alternates: {canonical: url},
    openGraph: {title, description, url, type: 'website', siteName: TCPS_SITE.name, locale: 'en_IN', images: [{url: abs('/opengraph-image'), width: 1200, height: 630, alt: TCPS_SITE.name}]},
    twitter: {card: 'summary_large_image', title, description, images: [abs('/opengraph-image')]},
  };
}

export const orgLd = () => ({
  '@context': 'https://schema.org', '@type': 'EducationalOrganization', name: TCPS_SITE.name, url: abs('/'), telephone: TCPS_SITE.phone,
  address: {'@type': 'PostalAddress', ...ADDRESS},
  openingHoursSpecification: OPENING_HOURS.map(h => ({'@type': 'OpeningHoursSpecification', dayOfWeek: [...h.schemaDays], opens: h.opens, closes: h.closes})),
});

/** `fee` is the published course fee in rupees, or undefined when none is set (then no price is stated). */
export const courseLd = (c: C, weeks: string, fee?: number) => ({
  '@context': 'https://schema.org', '@type': 'Course', name: c.title, description: c.summary, url: abs('/tcps/courses/' + c.id),
  provider: {'@type': 'EducationalOrganization', name: TCPS_SITE.name, url: abs('/')},
  ...(fee ? {offers: {'@type': 'Offer', category: 'Paid', price: String(fee), priceCurrency: 'INR', url: abs('/tcps/courses/' + c.id)}} : {}),
  timeRequired: weeks,
});

/** Questions the page itself answers, and nothing else. */
export const faqs = (c: C, weeks: string, fee?: number) => [
  {q: `How long is ${c.title}?`, a: `The course runs for ${weeks}.`},
  {q: 'What does the course fee cover?', a: fee ? `The course fee is Rs ${fee.toLocaleString('en-IN')}. This is the course fee only; GST as applicable is charged separately.` : 'A counsellor will share the course fee. The fee is for the course only; GST as applicable is charged separately.'},
  {q: 'How do I ask about batches?', a: `Send the enquiry form on this page, or call ${TCPS_SITE.phone}.`},
];
export const faqLd = (items: {q: string; a: string}[]) => ({'@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: items.map(i => ({'@type': 'Question', name: i.q, acceptedAnswer: {'@type': 'Answer', text: i.a}}))});
