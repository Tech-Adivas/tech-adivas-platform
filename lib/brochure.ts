import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';

/** Programme brochures are PDFs kept in content/brochures/<programme slug>.pdf, outside public/, so they are served only through /api/brochure after a contact request. */
const file = (slug: string) => (/^[a-z0-9-]{1,60}$/.test(slug) ? join(process.cwd(), 'content', 'brochures', slug + '.pdf') : '');
export const hasBrochure = (slug: string) => { const f = file(slug); return !!f && existsSync(f); };
export const readBrochure = (slug: string) => (hasBrochure(slug) ? readFileSync(file(slug)) : null);
