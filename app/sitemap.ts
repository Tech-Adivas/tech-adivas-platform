import type {MetadataRoute} from 'next';

// Read SITE_URL when requested, not when the image is built (a static copy shipped http://localhost:3000 to production).
export const dynamic = 'force-dynamic';
import {courses} from '@/lib/taxonomy';
import {flagshipRoutes} from '@/lib/flagship-routes';
import {audiences} from '@/lib/audiences';
import {siteBase} from '@/lib/seo';

// Each surface lists only its own pages on its own domain. The corporate service also receives EDUCATION_URL (for redirects), so choose by surface.
const corporate = process.env.APP_SURFACE === 'engineering';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteBase();
  if (corporate) return ['/', '/services', '/readiness', '/contact', '/privacy'].map(p => ({url: base + p, changeFrequency: 'monthly' as const, priority: p === '/' ? 1 : p === '/privacy' ? 0.3 : 0.7}));
  const pages = ['/school', '/school/courses', '/school/challenge', '/school/path', '/school/career', '/school/how-you-learn', '/school/placements', '/school/contact', '/school/sample', '/school/privacy', '/school/routes', '/school/certificates', '/school/ai-pathways'];
  return [
    ...pages.map(p => ({url: base + p, changeFrequency: 'monthly' as const, priority: p === '/school' ? 1 : 0.7})),
    ...flagshipRoutes.map(r => ({url: `${base}/school/routes/${r.id}`, changeFrequency: 'monthly' as const, priority: 0.8})),
    ...audiences.map(a => ({url: `${base}/school/for/${a.slug}`, changeFrequency: 'monthly' as const, priority: 0.8})),
    ...courses.map(c => ({url: `${base}/school/courses/${c.id}`, changeFrequency: 'monthly' as const, priority: 0.6})),
  ];
}
