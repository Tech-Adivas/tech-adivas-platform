import type {MetadataRoute} from 'next';

// Read SITE_URL when requested, not when the image is built (a static copy shipped http://localhost:3000 to production).
export const dynamic = 'force-dynamic';
import {publicCourses as courses} from '@/lib/taxonomy';
import {flagshipRoutes} from '@/lib/flagship-routes';
import {siteBase} from '@/lib/seo';

// Each surface lists only its own pages on its own domain. The corporate service also receives EDUCATION_URL (for redirects), so choose by surface.
const corporate = process.env.APP_SURFACE === 'engineering';
const tcps = process.env.APP_SURFACE === 'tcps';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteBase();
  if(process.env.APP_SURFACE==='finance')return [];
  if (tcps) { const {tcpsCourses} = await import('@/lib/sites'); return [...['/', '/tcps/courses', '/tcps/contact', '/tcps/privacy'].map(p => ({url: base + p, changeFrequency: 'monthly' as const, priority: p === '/' ? 1 : 0.7})), ...tcpsCourses.map(c => ({url: `${base}/tcps/courses/${c.id}`, changeFrequency: 'monthly' as const, priority: 0.6}))]; }
  if (corporate) return ['/', '/services', '/readiness', '/contact', '/privacy', '/terms'].map(p => ({url: base + p, changeFrequency: 'monthly' as const, priority: p === '/' ? 1 : p === '/privacy' || p === '/terms' ? 0.3 : 0.7}));
  const pages = ['/school', '/school/learning-paths', '/school/courses', '/school/path', '/school/how-you-learn', '/school/certificates', '/school/diagnostic', '/school/proof', '/school/clinic', '/school/admissions', '/school/help', '/school/contact', '/school/sample', '/school/privacy', '/school/routes'];
  // Last published change per course from the content studio. Pages with no real change date carry no <lastmod>: a date that changes on every request teaches search engines to ignore it.
  const touched = new Map<string, Date>();
  try { const {database} = await import('@tech-adivas-tass/platform-kit/lib/platform'); for (const r of (await database().prepare("SELECT course_id,max(updated) AS u FROM course_content_versions WHERE status IN ('published','scheduled_review') GROUP BY course_id").all<any>()).results) touched.set(r.course_id, new Date(Number(r.u))); } catch { /* no database: fall back to the build date */ }
  // Offer pages exist only while an offer is approved and in date, so the sitemap lists none until then.
  let offerIds: string[] = [];
  try { offerIds = (await (await import('@/lib/commercial-public')).publicCommercial()).offers.map(o => o.id); } catch { offerIds = []; }
  return [
    ...pages.map(p => ({url: base + p, changeFrequency: 'monthly' as const, priority: p === '/school' ? 1 : 0.7})),
    ...offerIds.map(id => ({url: `${base}/school/offers/${id}`, changeFrequency: 'monthly' as const, priority: 0.5})),
    ...flagshipRoutes.map(r => ({url: `${base}/school/routes/${r.id}`, changeFrequency: 'monthly' as const, priority: 0.8})),
    ...courses.map(c => ({url: `${base}/school/courses/${c.id}`, ...(touched.get(c.id) ? {lastModified: touched.get(c.id)} : {}), changeFrequency: 'monthly' as const, priority: 0.6})),
  ];
}
