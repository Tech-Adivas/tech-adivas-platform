import {database, limited} from '@tech-adivas-tass/platform-kit/lib/security';
import {networkKey} from '@tech-adivas-tass/platform-kit/lib/platform';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {createLead} from '@/lib/leads';
import {signPayload, readPayload} from '@/lib/challenge';
import {programmeBySlug, unlisted} from '@/lib/programmes';
import {readBrochure} from '@/lib/brochure';
import {brochureAvailable, brochureBytes} from '@/lib/brochure-store';
import {storageFromEnv} from '@/lib/storage';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

const offered = async (slug: string) => { const p = programmeBySlug(slug); return p && !unlisted.has(p.code) && await brochureAvailable(database(), p.code, slug) ? p : null; };
const closed = () => process.env.APP_SURFACE === 'engineering' || process.env.APP_SURFACE === 'tcps';

/** A visitor asks for a programme brochure: their contact request is saved as an enquiry, and they get a 30-minute download link. */
export async function POST(request: Request) {
  try {
    if (closed()) return json({error: 'Not found.'}, 404);
    const b = await readJson(request), s = (v: unknown, n = 100) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
    if (s(b.contact_extra)) return json({ok: true});   // honeypot: a hidden, inert field with an unremarkable name, so browser and password-manager autofill leave it empty
    const ip = networkKey(request), limit = async () => { if (await limited('brochure:' + ip, ip === 'gateway' ? 200 : 20, 3600000)) throw new Denied(429, 'Too many requests. Please try again later or call us.'); };
    const person = {name: b.name, phone: b.phone, email: b.email, consent: b.consent, requestType: 'enquiry'};
    const grant = (p: string, url: string) => json({ok: true, url: url + '&t=' + encodeURIComponent(signPayload({p, exp: Date.now() + 30 * 60_000}))});
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s(b.email, 200))) return json({error: 'Enter a valid email address.', fields: {email: 'Enter a valid email address.'}}, 400);
    const p = await offered(s(b.programme, 60));
    if (!p) return json({error: 'This brochure is not available. A counsellor can send it to you.'}, 404);
    await limit();
    await createLead(database(), {...person, message: 'Brochure request: ' + p.title, source: 'brochure', landing: '/school/programmes/' + p.slug} as any);
    return grant(p.slug, '/api/brochure?p=' + p.slug);
  } catch (e) { return fail(e); }
}

/** The brochure itself, only with a link issued by the request above. */
export async function GET(request: Request) {
  try {
  if (closed()) return Response.json({error: 'Not found.'}, {status: 404});
  const q = new URL(request.url).searchParams, slug = (q.get('p') || '').slice(0, 60), grant = readPayload<{p: string}>(q.get('t'));
  const prog = grant && grant.p === slug ? await offered(slug) : null;
  if (!prog) return Response.json({error: 'This download link has expired. Please request the brochure again.'}, {status: 403, headers: {'Cache-Control': 'no-store'}});
  const bytes = await brochureBytes(database(), storageFromEnv(), prog.code, () => readBrochure(slug));
  if (!bytes) return Response.json({error: 'This brochure is not available right now. A counsellor can send it to you.'}, {status: 404, headers: {'Cache-Control': 'no-store'}});
  return new Response(bytes as any, {headers: {'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="adivas-${slug}-brochure.pdf"`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff'}});
  } catch (e) { return fail(e); }
}
