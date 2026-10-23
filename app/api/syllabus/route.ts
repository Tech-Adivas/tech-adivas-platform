import {limited} from '@/lib/security';
import {networkKey} from '@/lib/platform';
import {publicCourseById, durationLabel, levelLabel, subjectLabel} from '@/lib/taxonomy';
import {getContent} from '@/lib/content-store';
import {publicCourseOverview} from '@/lib/public-course-overview';
import {publicFees} from '@/lib/public-fees';
import {buildSyllabusPdf} from '@/lib/syllabus-pdf';
export const dynamic = 'force-dynamic';

/** Public: the syllabus overview of one public course as a PDF, built from the public overview only. */
export async function GET(request: Request) {
  if (process.env.APP_SURFACE === 'engineering') return Response.json({error: 'Not found.'}, {status: 404});
  const id = (new URL(request.url).searchParams.get('course') || '').slice(0, 100), c = publicCourseById(id);
  if (!c) return Response.json({error: 'Course not found.'}, {status: 404});
  const ip = networkKey(request);
  if (await limited('syllabus:' + ip, ip === 'gateway' ? 600 : 30, 3600_000)) return Response.json({error: 'Too many downloads. Please try again later.'}, {status: 429});
  const content = await getContent(id);
  if (!content) return Response.json({error: 'The overview is not available yet. A counsellor can send it to you.'}, {status: 404});
  const fees = await publicFees();
  const bytes = await buildSyllabusPdf({id, title: c.title, level: levelLabel(c.level), duration: durationLabel(c.weeks), subject: subjectLabel(c.subject), fee: fees[id] ?? null, overview: publicCourseOverview(content)});
  return new Response(Buffer.from(bytes), {headers: {'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="adivas-${id}-syllabus-overview.pdf"`, 'Cache-Control': 'public, max-age=300', 'X-Content-Type-Options': 'nosniff'}});
}
