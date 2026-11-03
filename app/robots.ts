import type {MetadataRoute} from 'next';

const base = (process.env.EDUCATION_URL || process.env.SITE_URL || 'http://localhost:3000').replace(/\/$/, '');

export default function robots(): MetadataRoute.Robots {
  return {rules: [{userAgent: '*', allow: '/', disallow: ['/admin', '/learn', '/api/']}], sitemap: base + '/sitemap.xml'};
}
