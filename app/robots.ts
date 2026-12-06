import type {MetadataRoute} from 'next';

// Read SITE_URL when requested, not when the image is built (a static copy shipped http://localhost:3000 to production).
export const dynamic = 'force-dynamic';

import {siteBase} from '@/lib/seo';

export default function robots(): MetadataRoute.Robots {
  if (process.env.APP_SURFACE === 'finance') return {rules:[{userAgent:'*',disallow:'/'}]};
  if (process.env.APP_SURFACE === 'tcps') return {rules: [{userAgent: '*', allow: '/', disallow: ['/api/']}], sitemap: siteBase() + '/sitemap.xml'};
  return {rules: [{userAgent: '*', allow: '/', disallow: ['/finance', '/admin', '/learn', '/parent', '/trainer', '/passport', '/verify/', '/notifications', '/api/']}], sitemap: siteBase() + '/sitemap.xml'};
}
