import {database, sessionActor, limited} from '@tech-adivas-tass/platform-kit/lib/security';
import {networkKey} from '@tech-adivas-tass/platform-kit/lib/platform';
import {can} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {createLead, listLeadsPage, updateLead, assignLead, listCounsellors, addLeadNote, leadNotes} from '@/lib/leads';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering' || process.env.APP_SURFACE === 'tcps') return json({error: 'Not found.'}, 404);
    const db = database(), actor = await sessionActor();
    const q = new URL(request.url).searchParams;
    if (actor && await limited('leads-read:' + actor.id, 120, 60_000)) throw new Denied(429, 'Too many requests. Please wait a minute and try again.');
    if (q.get('op') === 'notes') return json({notes: await leadNotes(db, actor, (q.get('id') || '').slice(0, 100))});
    if (q.get('op') === 'counsellors') return json({counsellors: await listCounsellors(db, actor)});
    return json({...await listLeadsPage(db, actor, Number(q.get('offset')) || 0), canAssign: await can(db, actor, 'leads.assign')});
  } catch (e) { return fail(e); }
}

export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const b = await readJson(request), db = database(), s = (v: unknown, n = 100) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
    const action = s(b.action, 20);
    if (process.env.APP_SURFACE === 'tcps' && action !== 'create') return json({error: 'Not found.'}, 404);   // the public TCPS site offers the enquiry form only, never staff actions
    if (action === 'create') {                       // public: a visitor asking for fees, a demo, counselling or a callback
      if (s(b.website)) return json({ok: true});     // honeypot field: bots fill it, people never see it
      const ip = networkKey(request);
      if (await limited('lead:' + ip, ip === 'gateway' ? 200 : 6, 3600000)) throw new Denied(429, 'Too many requests. Please try again later or call us.');
      await createLead(db, b);
      return json({ok: true});                       // identical response whether or not a duplicate existed
    }
    const actor = await sessionActor();
    if (action === 'update') return json(await updateLead(db, actor, s(b.id), {status: b.status, nextFollowUp: b.nextFollowUp, base: b.base, reason: b.reason, lostReason: b.lostReason, lostDetail: b.lostDetail, wonCourseId: b.wonCourseId}));
    if (action === 'note') return json(await addLeadNote(db, actor, s(b.id), b.note));
    if (action === 'assign') return json(await assignLead(db, actor, s(b.id), s(b.counsellorId)));
    return json({error: 'Unknown operation.'}, 400);
  } catch (e) { return fail(e); }
}
