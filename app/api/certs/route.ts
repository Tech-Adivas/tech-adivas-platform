import {database, sessionActor, limited} from '@tech-adivas-tass/platform-kit/lib/security';
import {networkKey} from '@tech-adivas-tass/platform-kit/lib/platform';
import {verifyCertificate, issueCertificate, revokeCertificate, certificateEligibility, listIssuedCertificates} from '@/lib/learning';
import {Denied, requirePermission} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {getContent} from '@/lib/content-store';
import {fail, json, readJson} from '../_http';
import {buildCertificatePdf} from '@/lib/certificate-pdf';
import {courseById, durationLabel} from '@/lib/taxonomy';
import {SCHOOL_SITE} from '@/lib/site';
export const dynamic = 'force-dynamic';

const s = (v: unknown, n = 100) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
/** The weighted certification policy of a course, from its live content (the same content learners are taught from). */
const policyOf = async (courseId: string) => (await getContent(courseId))?.certification ?? null;

export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const p = new URL(request.url).searchParams, db = database();
    if (p.get('op') === 'eligibility') {                                   // staff: before issuing
      const actor = await sessionActor();
      await requirePermission(db, actor, 'certificates.issue');
      { const courseId = s(p.get('courseId')); return json(await certificateEligibility(db, s(p.get('studentId')), courseId, Date.now(), await policyOf(courseId))); }
    }
    if (p.get('op') === 'list') return json({certificates: await listIssuedCertificates(db, await sessionActor())});   // staff
    if (p.get('op') === 'pdf') return await certificatePdf(db, p.get('id'), p.get('download') === '1');   // the owner (or certificate staff) gets the PDF
    // Public verification: rate-limited, and the answer is the same shape for unknown and malformed codes.
    const ip = networkKey(request);
    try { if (await limited('verify:' + ip, ip === 'gateway' ? 600 : 60, 3600000)) throw new Denied(429, 'Too many checks. Please try again later.'); } catch (e) { if (e instanceof Denied) throw e; }
    return json(await verifyCertificate(db, p.get('code')));
  } catch (e) { return fail(e); }
}

export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const b = await readJson(request), db = database(), actor = await sessionActor();
    switch (s(b.action, 30)) {
      case 'issue': { const courseId = s(b.courseId); return json(await issueCertificate(db, actor, s(b.studentId), courseId, b.overrideReason, Date.now(), await policyOf(courseId))); }
      case 'revoke': return json(await revokeCertificate(db, actor, s(b.id), b.reason));
      default: return json({error: 'Unknown operation.'}, 400);
    }
  } catch (e) { return fail(e); }
}

/** The certificate as a PDF: inline for the page viewer, or as a download. Only the person it was issued to, or staff who issue certificates, may fetch it; a revoked certificate has none. */
async function certificatePdf(db: ReturnType<typeof database>, id: string | null, download: boolean) {
  const actor = await sessionActor();
  if (!actor) throw new Denied(403, 'Please sign in to see your certificate.');
  const row = await db.prepare('SELECT x.id,x.student_id,x.course_id,x.verify_code,x.issued_at,x.revoked_at,s.name FROM certificates x JOIN students s ON s.id=x.student_id WHERE x.id=?').bind(String(id ?? '')).first<any>();
  if (!row) throw new Denied(404, 'Certificate not found.');
  if (row.student_id !== actor.id) await requirePermission(db, actor, 'certificates.issue');
  if (row.revoked_at) throw new Denied(404, 'This certificate has been withdrawn by the institute.');
  const course = courseById(row.course_id), title = (await db.prepare('SELECT title FROM courses WHERE id=?').bind(row.course_id).first<{title: string}>())?.title ?? course?.title ?? row.course_id;
  const base = SCHOOL_SITE;
  // Training period: from the batch the learner joined for this course (else their enrolment) to the day the certificate was issued. Length is shown in months only.
  const began = await db.prepare(`SELECT min(b.starts_on) AS d FROM batch_members m JOIN batches b ON b.id=m.batch_id WHERE m.student_id=? AND b.course_id=? AND m.status IN ('active','completed')`).bind(row.student_id, row.course_id).first<{d: number | null}>();
  const enrol = await db.prepare('SELECT starts FROM enrolments WHERE student_id=? AND course_id=?').bind(row.student_id, row.course_id).first<{starts: number}>();
  const startedAt = Number(began?.d || enrol?.starts || 0) || null;
  const bytes = await buildCertificatePdf({name: row.name, course: title.replace(/^Complete beginner - /, ''), duration: course ? durationLabel(course.weeks) : undefined, issuedAt: Number(row.issued_at), startedAt: startedAt && startedAt <= Number(row.issued_at) ? startedAt : null, code: row.verify_code, baseUrl: base});
  const file = `ADIVAS-Certificate-${String(title).replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60)}.pdf`;
  return new Response(Buffer.from(bytes), {headers: {'Content-Type': 'application/pdf', 'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${file}"`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff'}});
}
