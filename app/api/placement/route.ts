import {database, sessionActor} from '@/lib/security';
import * as P from '@/lib/placement';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

const s = (v: unknown, n = 100) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

// Placement hub. Learner operations act only on the signed-in learner; staff operations need the placement.manage permission.
export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const p = new URL(request.url).searchParams, op = p.get('op'), db = database(), actor = await sessionActor();
    switch (op) {
      case 'profile': return json(await P.myProfile(db, actor));
      case 'openings': return json({openings: await P.browseOpportunities(db, actor)});
      case 'applications': return json({applications: await P.myApplications(db, actor)});
      case 'my-outcomes': return json({outcomes: await P.myOutcomes(db, actor)});
      case 'employers': return json({employers: await P.listEmployers(db, actor)});
      case 'staff-openings': return json({openings: await P.listOpportunitiesStaff(db, actor)});
      case 'staff-applications': return json({applications: await P.listApplications(db, actor, s(p.get('id')))});
      case 'outcomes': return json({outcomes: await P.listOutcomes(db, actor)});
      default: return json({error: 'Unknown operation.'}, 400);
    }
  } catch (e) { return fail(e); }
}

export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const b = await readJson(request), db = database(), actor = await sessionActor();
    switch (s(b.action, 30)) {
      case 'save-profile': return json(await P.saveProfile(db, actor, {optedIn: b.optedIn, headline: b.headline, preferences: b.preferences}));
      case 'apply': return json(await P.apply(db, actor, s(b.opportunityId), b.note, Date.now(), b.shareContact === true));
      case 'withdraw': return json(await P.withdrawApplication(db, actor, s(b.id)));
      case 'confirm-outcome': return json(await P.confirmOutcome(db, actor, s(b.id)));
      case 'dispute-outcome': return json(await P.disputeOutcome(db, actor, s(b.id)));
      case 'create-employer': return json(await P.createEmployer(db, actor, b as any));
      case 'update-employer': return json(await P.updateEmployer(db, actor, s(b.id), b as any));
      case 'employer-status': return json(await P.setEmployerStatus(db, actor, s(b.id), b.status));
      case 'approve-listing': return json(await P.approveListing(db, actor, s(b.id), b.evidence));
      case 'unlist': return json(await P.unlistEmployer(db, actor, s(b.id)));
      case 'create-opening': return json(await P.createOpportunity(db, actor, b as any));
      case 'publish-opening': return json(await P.publishOpportunity(db, actor, s(b.id)));
      case 'update-opening': return json(await P.updateOpportunity(db, actor, s(b.id), b as any));
      case 'delete-opening': return json(await P.deleteDraftOpportunity(db, actor, s(b.id)));
      case 'close-opening': return json(await P.closeOpportunity(db, actor, s(b.id)));
      case 'set-status': return json(await P.setApplicationStatus(db, actor, s(b.id), b.status, b.note));
      case 'record-outcome': return json(await P.recordOutcome(db, actor, b as any));
      case 'verify-outcome': return json(await P.verifyOutcome(db, actor, s(b.id)));
      case 'update-outcome': return json(await P.updateOutcome(db, actor, s(b.id), b as any));
      case 'void-outcome': return json(await P.voidOutcome(db, actor, s(b.id), b.reason));
      default: return json({error: 'Unknown operation.'}, 400);
    }
  } catch (e) { return fail(e); }
}
