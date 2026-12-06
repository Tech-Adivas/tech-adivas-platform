import {database, sessionActor, limited} from '@tech-adivas-tass/platform-kit/lib/security';
import {listCommercial, createItem, updateItem, proposeItem, approveItem, retireItem, setCourseTerms, KINDS, type Kind} from '@/lib/commercial';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

// Internal commercial terms. Every operation re-checks permission on the server; nothing here is cached or public.
export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const op = new URL(request.url).searchParams.get('op'), db = database(), actor = await sessionActor();
    if (actor && await limited('commercial:' + actor.id, 120, 60_000)) throw new Denied(429, 'Too many requests. Please wait a minute and try again.');
    if (op === 'list') return json(await listCommercial(db, actor));
    return json({error: 'Unknown operation.'}, 400);
  } catch (e) { return fail(e); }
}

export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const b = await readJson(request, 16384), db = database(), actor = await sessionActor(), s = (v: unknown, n = 100) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
    if (actor && await limited('commercial:' + actor.id, 120, 60_000)) throw new Denied(429, 'Too many requests. Please wait a minute and try again.');
    const item = s(b.item, 10) as Kind, id = s(b.id), data = b.data && typeof b.data === 'object' && !Array.isArray(b.data) ? b.data as Record<string, unknown> : {};
    if (!KINDS.includes(item)) throw new Denied(400, 'Unknown item type.');
    switch (s(b.action, 30)) {
      case 'create': return json(await createItem(db, actor, item, data));
      case 'update': return json(await updateItem(db, actor, item, id, data));
      case 'terms': return json(await setCourseTerms(db, actor, id, data));
      case 'propose': return json(await proposeItem(db, actor, item, id));
      case 'approve': return json(await approveItem(db, actor, item, id));
      case 'retire': return json(await retireItem(db, actor, item, id));
      default: return json({error: 'Unknown operation.'}, 400);
    }
  } catch (e) { return fail(e); }
}
