import type {Metadata} from 'next';
import {CONTACT_PHONE, OPENING_HOURS} from './site';

/**
 * Search and sharing metadata, defined once. Every public page gets a unique title and description, a canonical address, share cards,
 * and (where useful) structured data. Nothing here invents facts: names, addresses and descriptions come from the site's own content.
 */
export const isCorporate = () => process.env.APP_SURFACE === 'engineering';
/** The one address search engines should treat as the site's home. CANONICAL_URL lets the corporate site choose www or the bare domain. */
export const siteBase = () => (process.env.CANONICAL_URL || process.env.SITE_URL || 'http://localhost:3000').replace(/\/$/, '');

export const COMPANY = {name: 'Tech Adivas Software Solutions Pvt Ltd', short: 'Tech Adivas', email: 'contact@techadivas.com', logo: '/brand/ta-tile-96.png'};
// Phone comes from lib/site.ts, the single source of the public contact details, so the structured data can never drift from the page.
export const SCHOOL = {name: 'ADIVAS School of Future Technologies', short: 'ADIVAS', phone: CONTACT_PHONE};
export const ADDRESS = {streetAddress: '231, 1st Floor, Church Road, Anna Nagar', addressLocality: 'Madurai', addressRegion: 'Tamil Nadu', postalCode: '625020', addressCountry: 'IN'};

/** Search results show about 60 characters of a title and 155 of a description; longer text is cut mid-sentence. */
export const TITLE_MAX = 65, DESCRIPTION_MAX = 160;

export type PageMeta = {title: string; description: string; path: string; absoluteTitle?: boolean; noindex?: boolean; image?: string};
export function pageMeta({title, description, path, absoluteTitle = false, noindex = false, image = '/opengraph-image'}: PageMeta): Metadata {
  const images = [{url: image, width: 1200, height: 630, alt: title}];
  return {
    title: absoluteTitle ? {absolute: title} : title,
    description,
    alternates: {canonical: path},
    openGraph: {title, description, url: path, type: 'website', siteName: isCorporate() ? COMPANY.short : SCHOOL.short, locale: 'en_IN', images},
    twitter: {card: 'summary_large_image', title, description, images: [image]},
    ...(noindex ? {robots: {index: false, follow: false}} : {}),
  };
}

/** Site-wide defaults, set in the root layout. */
export function rootMeta(): Metadata {
  const corp = isCorporate();
  const verification: Metadata['verification'] = {};
  if (process.env.GOOGLE_SITE_VERIFICATION) verification.google = process.env.GOOGLE_SITE_VERIFICATION;
  if (process.env.BING_SITE_VERIFICATION) verification.other = {'msvalidate.01': process.env.BING_SITE_VERIFICATION};
  return {
    metadataBase: new URL(siteBase()),
    title: corp ? {default: 'Enterprise software, AI & cloud engineering | Tech Adivas', template: '%s | Tech Adivas'} : {default: 'ADIVAS School of Future Technologies | Courses in Madurai', template: '%s | ADIVAS'},
    description: corp ? 'Enterprise software, applied AI and cloud engineering from Tech Adivas in Madurai: governed delivery, security by design and clear architecture.' : 'Technology programmes for school students, college students and working professionals in Madurai, with labs and verifiable certificates.',
    applicationName: corp ? COMPANY.short : SCHOOL.short,
    verification,
    openGraph: {siteName: corp ? COMPANY.short : SCHOOL.short, locale: 'en_IN', type: 'website'},
    twitter: {card: 'summary_large_image'},
  };
}

// ---- structured data (schema.org). Each builder returns a plain object; <JsonLd> serialises it safely. ----------------------
const abs = (path: string) => siteBase() + path;
export const organizationLd = () => ({'@context': 'https://schema.org', '@type': 'Organization', name: COMPANY.name, alternateName: COMPANY.short, url: abs('/'), logo: abs(COMPANY.logo), email: COMPANY.email, address: {'@type': 'PostalAddress', ...ADDRESS}});
export const websiteLd = (name: string, path = '/') => ({'@context': 'https://schema.org', '@type': 'WebSite', name, url: abs(path), inLanguage: 'en-IN'});
export const schoolLd = () => ({'@context': 'https://schema.org', '@type': 'EducationalOrganization', name: SCHOOL.name, url: abs('/school'), telephone: SCHOOL.phone, email: COMPANY.email, address: {'@type': 'PostalAddress', ...ADDRESS}, areaServed: 'Madurai, Tamil Nadu, India', knowsLanguage: ['en', 'ta'], openingHoursSpecification: OPENING_HOURS.map(h => ({'@type': 'OpeningHoursSpecification', dayOfWeek: [...h.schemaDays], opens: h.opens, closes: h.closes}))});
export const breadcrumbLd = (items: {name: string; path: string}[]) => ({'@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map((x, i) => ({'@type': 'ListItem', position: i + 1, name: x.name, item: abs(x.path)}))});
export const faqLd = (qa: [string, string][]) => ({'@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qa.map(([q, a]) => ({'@type': 'Question', name: q, acceptedAnswer: {'@type': 'Answer', text: a}}))});
export const servicesLd = (items: {name: string; description: string; path: string}[]) => ({'@context': 'https://schema.org', '@type': 'ItemList', itemListElement: items.map((s, i) => ({'@type': 'ListItem', position: i + 1, item: {'@type': 'Service', name: s.name, description: s.description, url: abs(s.path), provider: {'@type': 'Organization', name: COMPANY.name, url: abs('/')}, areaServed: 'IN'}}))});
export const contactLd = () => ({'@context': 'https://schema.org', '@type': 'ContactPage', name: `Contact ${COMPANY.short}`, url: abs('/contact'), mainEntity: organizationLd()});
