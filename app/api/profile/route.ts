import {database, sessionActor} from '@tech-adivas-tass/platform-kit/lib/security';
import {eraseEnquiryData, previewEnquiryErasure, exportMyData, listDataRequests, myProfile, requestErasure, resolveDataRequest, updateMyContact, withdrawErasureRequest} from '@/lib/privacy';
import {storageFromEnv} from '@/lib/storage';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const db = database(), actor = await sessionActor(), op = new URL(request.url).searchParams.get('op');
    if (op === 'export') {
      const data = await exportMyData(db, actor);
      return new Response(JSON.stringify(data, null, 2), {headers: {'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': 'attachment; filename="my-adivas-data.json"', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff'}});
    }
    if (op === 'requests') return json({requests: await listDataRequests(db, actor)});
    return json(await myProfile(db, actor));
  } catch (e) { return fail(e); }
}

export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const b = await readJson(request, 4096), db = database(), actor = await sessionActor();
    switch (b.action) {
      case 'update-contact': return json(await updateMyContact(db, actor, {phone: b.phone, place: b.place}));
      case 'request-erasure': return json(await requestErasure(db, actor, b.reason));
      case 'withdraw-erasure': return json(await withdrawErasureRequest(db, actor));
      case 'resolve-request': return json(await resolveDataRequest(db, actor, b.id, b.decision, b.note, storageFromEnv()));
      case 'enquiry-erasure-preview': return json(await previewEnquiryErasure(db, actor, {email: b.email, phone: b.phone}));
      case 'enquiry-erasure': if (b.confirm !== true) return json({error: 'Please confirm the erasure.'}, 400); return json(await eraseEnquiryData(db, actor, {email: b.email, phone: b.phone}));
      default: return json({error: 'Unknown operation.'}, 400);
    }
  } catch (e) { return fail(e); }
}
