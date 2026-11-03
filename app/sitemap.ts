import type {MetadataRoute} from 'next';
import {courses} from '@/lib/taxonomy';

// Education pages only; the corporate site keeps its own surface. Set SITE_URL to the real domain in production.
const base = (process.env.EDUCATION_URL || process.env.SITE_URL || 'http://localhost:3000').replace(/\/$/, '');

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ['/school', '/school/courses', '/school/career', '/school/contact', '/school/privacy'];
  return [
    ...pages.map(p => ({url: base + p, changeFrequency: 'monthly' as const, priority: p === '/school' ? 1 : 0.7})),
    ...courses.map(c => ({url: `${base}/school/courses/${c.id}`, changeFrequency: 'monthly' as const, priority: 0.6})),
  ];
}
