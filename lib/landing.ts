/**
 * Where a visit came from and which page it started on, as two short codes. Only these fixed words are ever counted (never a URL, a referrer address,
 * a campaign name or anything typed), so the totals say "organic Google visits to the course pages" and nothing about any person.
 */
export const SOURCES = ['google', 'bing', 'search', 'social', 'whatsapp', 'referral', 'paid', 'campaign', 'direct'] as const;
export const PAGES = ['home', 'courses', 'course', 'challenge', 'path', 'career', 'contact', 'placements', 'routes', 'audience', 'other'] as const;
export type Source = (typeof SOURCES)[number];
export type Page = (typeof PAGES)[number];
export const LANDING_REF = new RegExp(`^(${SOURCES.join('|')}):(${PAGES.join('|')})$`);

const host = (u: string) => { try { return new URL(u).hostname.toLowerCase().replace(/^www\./, ''); } catch { return ''; } };
const is = (h: string, ...domains: string[]) => domains.some(d => h === d || h.endsWith('.' + d));

/** `referrer` is document.referrer, `search` is location.search, `own` is this site's hostname. Paid/campaign tags come from utm_medium and utm_source only as "present". */
export function classifySource(referrer: string, search: string, own: string): Source {
  const q = new URLSearchParams(search), medium = (q.get('utm_medium') || '').toLowerCase();
  if (/^(cpc|ppc|paid|paidsearch|paid_social|display)$/.test(medium) || q.has('gclid') || q.has('fbclid') && medium === 'paid') return 'paid';
  const h = host(referrer);
  if (h && h === own.replace(/^www\./, '')) return 'direct';                     // a click inside the site is not a new visit
  if (is(h, 'wa.me', 'whatsapp.com') || /^whatsapp$/i.test(q.get('utm_source') || '')) return 'whatsapp';
  if (is(h, 'google.com', 'google.co.in') || /^google\./.test(h)) return 'google';
  if (is(h, 'bing.com')) return 'bing';
  if (is(h, 'duckduckgo.com', 'yahoo.com', 'ecosia.org', 'yandex.com', 'startpage.com', 'brave.com')) return 'search';
  if (is(h, 'facebook.com', 'instagram.com', 'youtube.com', 'linkedin.com', 'x.com', 'twitter.com', 't.co', 'lnkd.in', 'l.facebook.com', 'l.instagram.com', 'reddit.com', 'telegram.org', 't.me')) return 'social';
  if (q.has('utm_source') || medium) return 'campaign';
  return h ? 'referral' : 'direct';
}
export function pageKey(pathname: string): Page {
  const p = pathname.replace(/\/+$/, '') || '/';
  if (p === '/school' || p === '/') return 'home';
  if (p === '/school/courses') return 'courses';
  if (/^\/school\/courses\/[^/]+$/.test(p)) return 'course';
  if (p === '/school/challenge' || p === '/school/diagnostic') return 'challenge';
  if (p === '/school/path') return 'path';
  if (p === '/school/contact') return 'contact';
  if (p === '/school/routes' || /^\/school\/routes\//.test(p)) return 'routes';
  return 'other';
}
