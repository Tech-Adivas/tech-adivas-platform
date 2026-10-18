import {database, sessionActor, limited} from '@/lib/security';
import {networkKey} from '@/lib/platform';
import {can} from '@/lib/rbac';
import {createLead, listLeads, updateLead, assignLead, listCounsellors, addLeadNote, leadNotes} from '@/lib/leads';
import {Denied} from '@/lib/rbac';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const db = database(), actor = await sessionActor();
    const q = new URL(request.url).searchParams;
    if (q.get('op') === 'notes') return json({notes: await leadNotes(db, actor, (q.get('id') || '').slice(0, 100))});
    if (q.get('op') === 'counsellors') return json({counsellors: await listCounsellors(db, actor)});
    return json({leads: await listLeads(db, actor), canAssign: await can(db, actor, 'leads.assign')});
  } catch (e) { return fail(e); }
}

export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const b = await readJson(request), db = database(), s = (v: unknown, n = 100) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
    const action = s(b.action, 20);
    if (action === 'create') {                       // public: a visitor asking for fees, a demo, counselling or a callback
      if (s(b.website)) return json({ok: true});     // honeypot field: bots fill it, people never see it
      const ip = networkKey(request);
      if (await limited('lead:' + ip, ip === 'gateway' ? 200 : 6, 3600000)) throw new Denied(403, 'Too many requests. Please try again later or call us.');
      await createLead(db, b);
      return json({ok: true});                       // identical response whether or not a duplicate existed
    }
    const actor = await sessionActor();
    if (action === 'update') return json(await updateLead(db, actor, s(b.id), {status: b.status, nextFollowUp: b.nextFollowUp, base: b.base}));
    if (action === 'note') return json(await addLeadNote(db, actor, s(b.id), b.note));
    if (action === 'assign') return json(await assignLead(db, actor, s(b.id), s(b.counsellorId)));
    return json({error: 'Unknown operation.'}, 400);
  } catch (e) { return fail(e); }
}
