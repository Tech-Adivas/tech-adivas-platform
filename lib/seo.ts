import type {Metadata} from 'next';
import {CONTACT_PHONE, OPENING_HOURS} from './site';
import {durationLabel} from './taxonomy';
import {FEE_NOTE, PRICE_EXCLUSION} from './fee-format';
import {TCPS_SITE, isTcps} from './sites';

/**
 * Search and sharing metadata, defined once. Every public page gets a unique title and description, a canonical address, share cards,
 * and (where useful) structured data. Nothing here invents facts: names, addresses and descriptions come from the site's own content.
 */
export const isCorporate = () => process.env.APP_SURFACE === 'engineering';
/** The one address search engines should treat as the site's home. CANONICAL_URL lets the corporate site choose www or the bare domain. */
export const siteBase = () => (process.env.CANONICAL_URL || process.env.SITE_URL || (process.env.APP_SURFACE==='engineering'?'https://www.techadivas.com':process.env.APP_SURFACE==='finance'?'https://finance.techadivas.com':'http://localhost:3000')).replace(/\/$/, '');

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
    openGraph: {title, description, url: path, type: 'website', siteName: isTcps() ? TCPS_SITE.name : isCorporate() ? COMPANY.short : SCHOOL.short, locale: 'en_IN', images},
    twitter: {card: 'summary_large_image', title, description, images: [image]},
    ...(noindex ? {robots: {index: false, follow: false}} : {}),
  };
}

/** Site-wide defaults, set in the root layout. */
export function rootMeta(): Metadata {
  const corp = isCorporate();
  if(process.env.APP_SURFACE==='finance')return {metadataBase:new URL(siteBase()),title:{default:'Company finance | Tech Adivas',template:'%s | Tech Adivas'},description:'Private company finance workspace.',robots:{index:false,follow:false}};
  if (isTcps()) {   // the TCPS site never carries ADIVAS names, cards or icons (its own icon is served by app/tcps/icon/route.tsx)
    return {metadataBase: new URL(siteBase()), title: {default: TCPS_SITE.name, template: '%s | TCPS'}, description: TCPS_SITE.tagline, applicationName: TCPS_SITE.short,
      openGraph: {siteName: TCPS_SITE.name, locale: 'en_IN', type: 'website'}, twitter: {card: 'summary_large_image'}};
  }
  const verification: Metadata['verification'] = {};
  if (process.env.GOOGLE_SITE_VERIFICATION) verification.google = process.env.GOOGLE_SITE_VERIFICATION;
  if (process.env.BING_SITE_VERIFICATION) verification.other = {'msvalidate.01': process.env.BING_SITE_VERIFICATION};
  return {
    metadataBase: new URL(siteBase()),
    title: corp ? {default: 'Enterprise software, AI & cloud engineering | Tech Adivas', template: '%s | Tech Adivas'} : {default: 'ADIVAS | Applied AI & Software Engineering School in Madurai', template: '%s | ADIVAS'},
    description: corp ? 'Enterprise software, applied AI and cloud engineering from Tech Adivas in Madurai: governed delivery, security by design and clear architecture.' : 'Hands-on programmes in applied AI and software engineering in Anna Nagar, Madurai. Small cohorts, admission by diagnostic, and working systems you build.',
    applicationName: corp ? COMPANY.short : SCHOOL.short,
    verification,
    openGraph: {siteName: corp ? COMPANY.short : SCHOOL.short, locale: 'en_IN', type: 'website'},
    twitter: {card: 'summary_large_image'},
  };
}

// ---- structured data (schema.org). Each builder returns a plain object; <JsonLd> serialises it safely. ----------------------
const abs = (path: string) => siteBase() + path;
export const organizationLd = () => ({'@context': 'https://schema.org', '@type': 'Organization', '@id':abs('/#organization'), name: COMPANY.name, alternateName: COMPANY.short, url: abs('/'), logo: abs(COMPANY.logo), email: COMPANY.email, address: {'@type': 'PostalAddress', ...ADDRESS}});
export const websiteLd = (name: string, path = '/') => ({'@context': 'https://schema.org', '@type': 'WebSite', '@id':abs(path+'#website'), name, url: abs(path), inLanguage: 'en-IN', publisher:{'@id':abs('/#organization')}});
export const schoolLd = () => ({'@context': 'https://schema.org', '@type': 'EducationalOrganization', '@id': abs('/school#organization'), name: SCHOOL.name, url: abs('/school'), logo: abs('/brand/ta-tile-96.png'), contactPoint: {'@type': 'ContactPoint', contactType: 'admissions', telephone: SCHOOL.phone, email: COMPANY.email, areaServed: 'IN', availableLanguage: ['en', 'ta']}, telephone: SCHOOL.phone, email: COMPANY.email, address: {'@type': 'PostalAddress', ...ADDRESS}, areaServed: 'Madurai, Tamil Nadu, India', knowsLanguage: ['en', 'ta'], openingHoursSpecification: OPENING_HOURS.map(h => ({'@type': 'OpeningHoursSpecification', dayOfWeek: [...h.schemaDays], opens: h.opens, closes: h.closes}))});
export const breadcrumbLd = (items: {name: string; path: string}[]) => ({'@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map((x, i) => ({'@type': 'ListItem', position: i + 1, name: x.name, item: abs(x.path)}))});
export const faqLd = (qa: [string, string][]) => ({'@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qa.map(([q, a]) => ({'@type': 'Question', name: q, acceptedAnswer: {'@type': 'Answer', text: a}}))});
export const servicesLd = (items: {name: string; description: string; path: string}[]) => ({'@context': 'https://schema.org', '@type': 'ItemList', itemListElement: items.map((s, i) => ({'@type': 'ListItem', position: i + 1, item: {'@type': 'Service', name: s.name, description: s.description, url: abs(s.path), provider: {'@type': 'Organization', '@id':abs('/#organization'), name: COMPANY.name, url: abs('/')}, areaServed: 'IN'}}))});
export const contactLd = () => ({'@context': 'https://schema.org', '@type': 'ContactPage', name: `Contact ${COMPANY.short}`, url: abs('/contact'), mainEntity: organizationLd()});

/**
 * Title and description for a course page: the name people search for, the city, and concrete facts from the catalogue (weeks, training hours),
 * kept inside search-result limits. Titles are unique per course (the code, such as "DOA / COA", is the fallback for very long names).
 */
/**
 * Search title, description and page heading for the flagship courses, in the words people in Madurai search with. Every claim in them is checked against the
 * course itself (what it teaches, how long it is): the data course teaches no Python, so those are not claimed here.
 */
export const FLAGSHIP_SEO: Record<string, {title: string; description: (months: string) => string; h1: string}> = {
  'python-full-stack-genai': {title: 'Python Full Stack & GenAI Course in Madurai | ADIVAS', h1: 'Python Full Stack Developer & Applied Generative AI Course in Madurai (with portfolio projects)',
    description: m => `Learn Python, Django, React and GenAI features in Madurai, with portfolio projects reviewed by trainers. ${m} for students and career changers.`},
  'data-analytics-power-bi': {title: 'Data Analytics & Business Intelligence Course, Madurai | ADIVAS', h1: 'Data Analytics, SQL & Power BI Training in Madurai',
    description: m => `Learn Excel, SQL, Power Query, DAX and Power BI in Madurai. Build a multi-branch business dashboard and a portfolio project. ${m}.`},
  'cloud-devops': {title: 'AWS Cloud & DevOps Training in Madurai | ADIVAS', h1: 'AWS Cloud & DevOps Training in Madurai: Linux, Docker, Terraform and CI/CD',
    description: m => `Learn Linux, AWS, GitHub Actions, Docker and Terraform in Madurai, finishing with a monitored cloud deployment. ${m} for IT learners.`},
};
export const flagshipH1 = (id: string) => FLAGSHIP_SEO[id]?.h1;

export function courseSeo(c: {id?: string; title: string; weeks: number; hours: number; summary: string}, fee?: number): {title: string; description: string} {
  const fl = c.id ? FLAGSHIP_SEO[c.id] : undefined;
  if (fl) {
    const d = fl.description(durationLabel(c.weeks).replace(/^./, ch => ch.toUpperCase())), priced = fee && fee > 0 ? ` Course fee ₹${fee.toLocaleString('en-IN')}${PRICE_EXCLUSION}.` : '';
    return {title: fl.title, description: d.length + priced.length <= DESCRIPTION_MAX ? d + priced : d};   // a price only ever with its exclusion; left out when it would not fit
  }
  const [code, name] = c.title.includes(' - ') ? [c.title.split(' - ')[0], c.title.split(' - ').slice(1).join(' - ')] : ['', c.title];
  const noun = /^(diploma|certificate|post graduate|advanced diploma|master)/i.test(name) ? '' : ' course';
  const options = [`${name}${noun} in Madurai (${durationLabel(c.weeks)}) | ADIVAS`, `${name}${noun} in Madurai | ADIVAS`, `${code || name} course in Madurai | ADIVAS`];
  const title = options.find(t => t.length <= TITLE_MAX) ?? `${(code || name).slice(0, TITLE_MAX - 31)} course in Madurai | ADIVAS`;
  // A price is only ever shown with its exclusion ("GST extra"); when the sentence would not fit, the price is left out rather than shown alone.
  const base = `${name}${noun} in Madurai: ${durationLabel(c.weeks)}, hands-on labs and a verifiable certificate. `;
  const priced = fee && fee > 0 ? `${name}${noun} in Madurai: ${durationLabel(c.weeks)}, course fee ₹${fee.toLocaleString('en-IN')}${PRICE_EXCLUSION}. ` : '';
  const lead = priced && priced.length <= DESCRIPTION_MAX - 30 ? priced : base;
  const full = lead + c.summary.trim();
  const cutAt = (t: string) => { const head = t.slice(0, DESCRIPTION_MAX), sentence = head.lastIndexOf('. '); if (sentence >= 120) return head.slice(0, sentence + 1); let w = head.slice(0, DESCRIPTION_MAX - 1).replace(/\s+\S*$/, ''); for (let i = 0; i < 4; i++) w = w.replace(/[,;:\s]+(and|or|with|to|for|of|a|an|the|in|on|using|by|from)$/i, ''); return w.replace(/[,;:.\s]+$/, '') + '.'; };
  const description = full.length <= DESCRIPTION_MAX ? full : cutAt(full);   // never ends in an ellipsis
  return {title, description};
}
export const courseListLd = (items: {name: string; id: string}[]) => ({'@context': 'https://schema.org', '@type': 'CollectionPage', name: 'ADIVAS course catalogue', url: abs('/school/courses'), about: 'AI and full-stack engineering courses in Madurai', mainEntity: {'@type': 'ItemList', numberOfItems: items.length, itemListElement: items.map((c, i) => ({'@type': 'ListItem', position: i + 1, name: c.name, url: abs('/school/courses/' + c.id)}))}});
export const schoolContactLd = () => ({'@context': 'https://schema.org', '@type': 'ContactPage', name: 'Speak to an ADIVAS counsellor', url: abs('/school/contact'), mainEntity: schoolLd()});

export type CourseLdInput = {id: string; title: string; description: string; code?: string; mode?: 'online' | 'offline' | 'mixed'; fee?: number | null; batches?: {mode: string; startsOn: number; code?: string}[]; weeks?: number; hours?: number; level?: string};
/** Course structured data. `offers` appears only when a staff-approved fee is passed in; `hasCourseInstance` lists open batches. */
export const courseLd = (c: CourseLdInput) => ({
  '@context': 'https://schema.org', '@type': 'Course', name: c.title, description: c.description, url: abs('/school/courses/' + c.id), courseCode: c.code ?? c.id, inLanguage: 'en-IN', ...(c.level ? {educationalLevel: c.level} : {}), ...(c.hours ? {timeRequired: 'PT' + Math.round(c.hours) + 'H'} : {}),
  provider: {'@type': 'EducationalOrganization', name: SCHOOL.name, url: abs('/school'), address: {'@type': 'PostalAddress', ...ADDRESS}},
  ...(c.fee && c.fee > 0 ? {offers: {'@type': 'Offer', category: 'Paid', price: c.fee, priceCurrency: 'INR', description: FEE_NOTE, url: abs('/school/courses/' + c.id)}} : {}),
  ...(c.batches?.length ? {hasCourseInstance: c.batches.map(b => ({'@type': 'CourseInstance', name: c.title + (b.code ? ' ' + b.code : ''), ...(c.weeks ? {courseWorkload: 'P' + c.weeks + 'W'} : {}), courseMode: b.mode === 'online' ? 'Online' : 'Onsite', startDate: new Date(b.startsOn + 19_800_000).toISOString().slice(0, 10), location: b.mode === 'online' ? undefined : {'@type': 'Place', address: {'@type': 'PostalAddress', ...ADDRESS}}}))} : {}),
});

export const webPageLd=(name:string,path:string)=>({'@context':'https://schema.org','@type':'WebPage','@id':abs(path+'#webpage'),name,url:abs(path),isPartOf:{'@id':abs('/#website')},publisher:{'@id':abs('/#organization')},inLanguage:'en-IN'});
