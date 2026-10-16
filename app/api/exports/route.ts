import {database, sessionActor} from '@/lib/security';
import {exportAttendance, exportLeads, exportResults, exportRoster, type CsvFile} from '@/lib/exports';
import {fail, json} from '../_http';
export const dynamic = 'force-dynamic';

const file = (f: CsvFile) => new Response(f.csv, {headers: {'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${f.filename}"`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff'}});

/** Staff CSV downloads. A GET with side effects only in the audit log; access is checked exactly as on the screens. */
export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const p = new URL(request.url).searchParams, op = p.get('op'), batch = (p.get('batch') || '').slice(0, 80), db = database(), actor = await sessionActor();
    switch (op) {
      case 'roster': return file(await exportRoster(db, actor, batch));
      case 'attendance': return file(await exportAttendance(db, actor, batch));
      case 'results': return file(await exportResults(db, actor, batch));
      case 'leads': return file(await exportLeads(db, actor));
      default: return json({error: 'Unknown export.'}, 400);
    }
  } catch (e) { return fail(e); }
}
