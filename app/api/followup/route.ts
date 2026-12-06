import {database, sessionActor, limited} from '@tech-adivas-tass/platform-kit/lib/security';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import * as fc from '@/lib/followup-centre';
import * as crm from '@/lib/crm';
import {can} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {captureConfigured, captureEnabled, numberTracks} from '@/lib/whatsapp-capture';
import {fail, json, readJson} from '../_http';
import {CRM_URL, followupMoved} from '@/lib/cutover';
export const dynamic = 'force-dynamic';

const s = (v: unknown, n = 100) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
async function scopeAdmin(db: ReturnType<typeof database>, actor: Awaited<ReturnType<typeof sessionActor>>) { if (!actor || !(await can(db, actor, 'leads.assign'))) throw new Denied(403, 'Only an administrator can do this.'); }
const off = () => process.env.APP_SURFACE === 'engineering' || process.env.APP_SURFACE === 'tcps';

export async function GET(request: Request) {
  try {
    if (off()) return json({error: 'Not found.'}, 404);
    const db = database(), actor = await sessionActor(), q = new URL(request.url).searchParams, op = q.get('op') || 'list';
    if (actor && await limited('fc-read:' + actor.id, 240, 60_000)) throw new Denied(429, 'Too many requests. Please wait a minute and try again.');
    if (op === 'list') return json({movedTo: followupMoved() ? CRM_URL : null, ...await fc.listEnquiries(db, actor, {track: q.get('track'), view: q.get('view'), q: q.get('q'), owner: q.get('owner'), tag: q.get('tag'), priority: q.get('priority')})});
    if (op === 'one') return json(await fc.getEnquiry(db, actor, s(q.get('id'))));
    if (op === 'dashboard') return json(await fc.dashboard(db, actor, q.get('track')));
    if (op === 'review') return json(await fc.weeklyReview(db, actor, q.get('track')));
    if (op === 'decisions') return json(await fc.listDecisions(db, actor, q.get('track')));
    if (op === 'wa-status') {
      if (!actor || !(await can(db, actor, 'leads.assign'))) throw new Denied(403, 'Only an administrator can see the WhatsApp set-up.');
      const e = process.env, n = [...numberTracks()].map(([, track]) => track);
      return json({enabled: captureEnabled(), configured: captureConfigured(), secret: !!e.WHATSAPP_APP_SECRET, verifyToken: !!e.WHATSAPP_VERIFY_TOKEN, school: n.includes('school'), business: n.includes('business'), webhook: '/api/whatsapp'});
    }
    if (op === 'fields') return json({fields: await crm.listFields(db, actor, q.get('all') === '1')});
    if (op === 'views') return json({views: await crm.listViews(db, actor)});
    if (op === 'duplicates') return json(await crm.findDuplicates(db, actor, q.get('track')));
    if (op === 'imports') return json({imports: await crm.listImports(db, actor), templates: await crm.listImportTemplates(db, actor, q.get('track')), fields: crm.IMPORT_FIELDS});
    if (op === 'staff') return json({staff: await fc.staffList(db, actor)});
    return json({error: 'Unknown operation.'}, 400);
  } catch (e) { return fail(e); }
}

export async function POST(request: Request) {
  try {
    if (off()) return json({error: 'Not found.'}, 404);
    const b = await readJson(request, 3_000_000), db = database(), actor = await sessionActor(), a = s(b.action, 30);
    if (actor && await limited('fc-write:' + actor.id, 240, 60_000)) throw new Denied(429, 'Too many changes in a minute. Please wait and try again.');
    if (a === 'create') return json(await fc.createEnquiry(db, actor, b));
    if (a === 'update') return json(await fc.updateEnquiry(db, actor, s(b.id), (b.patch && typeof b.patch === 'object' ? b.patch : {}) as Record<string, unknown>));
    if (a === 'stage') return json(await fc.moveStage(db, actor, s(b.id), b.stage, {reason: b.reason, detail: b.detail, nextAction: b.nextAction, nextActionDue: b.nextActionDue}));
    if (a === 'handoff') return json(await fc.handoff(db, actor, s(b.id), b.toId, b.note));
    if (a === 'share') return json(await fc.setCoOwners(db, actor, s(b.id), b.ids));
    if (a === 'note') return json(await fc.addNote(db, actor, s(b.id), b.note, b.contacted === true));
    if (a === 'schedule') return json(await fc.scheduleFollowup(db, actor, s(b.id), b));
    if (a === 'done') return json(await fc.completeFollowup(db, actor, s(b.followupId), {result: b.result, next: b.next && typeof b.next === 'object' ? b.next : undefined}));
    if (a === 'snooze') return json(await fc.snoozeFollowup(db, actor, s(b.followupId), b.due));
    if (a === 'decision') return json(await fc.addDecision(db, actor, b));
    if (a === 'import') return json(await crm.importContacts(db, actor, b));
    if (a === 'import-undo') return json(await crm.undoImport(db, actor, s(b.id)));
    if (a === 'template-save') return json(await crm.saveImportTemplate(db, actor, b));
    if (a === 'template-delete') return json(await crm.deleteImportTemplate(db, actor, s(b.id)));
    if (a === 'import-leads') { await scopeAdmin(db, actor); return json(await crm.syncLeadsToCentre(db)); }
    if (a === 'field-save') return json(await crm.saveField(db, actor, b));
    if (a === 'view-save') return json(await crm.saveView(db, actor, b));
    if (a === 'view-delete') return json(await crm.deleteView(db, actor, s(b.id)));
    if (a === 'bulk') return json(await crm.bulkApply(db, actor, {...b, action: b.op}));
    if (a === 'owner') return json(await crm.assignOwner(db, actor, s(b.id), b.ownerId));
    if (a === 'merge') return json(await crm.mergeEnquiries(db, actor, s(b.keepId), s(b.dropId)));
    return json({error: 'Unknown operation.'}, 400);
  } catch (e) { return fail(e); }
}
