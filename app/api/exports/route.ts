import {database, limited, sessionActor} from '@tech-adivas-tass/platform-kit/lib/security';
import {exportAttendance, exportLeads, exportResults, exportRoster, type CsvFile} from '@/lib/exports';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {attendanceComplianceRows, COMPLIANCE_HEADER} from '@/lib/attendance-extras';
import {toCsv} from '@/lib/exports';
import {fail, json} from '../_http';
export const dynamic = 'force-dynamic';

const file = (f: CsvFile) => new Response(f.csv, {headers: {...(f.truncated ? {'X-Export-Truncated': 'true'} : {}), 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${f.filename}"`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff'}});

/** Staff CSV downloads. A GET with side effects only in the audit log; access is checked exactly as on the screens. */
export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const p = new URL(request.url).searchParams, op = p.get('op'), batch = (p.get('batch') || '').slice(0, 80), db = database(), actor = await sessionActor();
    if (actor && await limited('export:' + actor.id, 20, 600_000)) throw new Denied(429, 'Too many exports. Please wait a few minutes and try again.');
    switch (op) {
      case 'roster': return file(await exportRoster(db, actor, batch));
      case 'attendance': return file(await exportAttendance(db, actor, batch));
      case 'results': return file(await exportResults(db, actor, batch));
      case 'attendance-compliance': { const rows = await attendanceComplianceRows(db, actor); return file({filename: 'attendance-compliance.csv', csv: toCsv(COMPLIANCE_HEADER, rows)}); }
      case 'leads': return file(await exportLeads(db, actor));
      default: return json({error: 'Unknown export.'}, 400);
    }
  } catch (e) { return fail(e); }
}
