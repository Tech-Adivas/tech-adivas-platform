import {revalidatePath} from 'next/cache';
import {database, sessionActor} from '@tech-adivas-tass/platform-kit/lib/security';
import {listStudioCourses, listVersions, getVersion, startDraft, saveDraft, submitForReview, reviewVersion, publishVersion, flagForReview, dueForReview, archiveVersion, courseEditors, setCourseEditor, MAX_BODY_BYTES} from '@/lib/studio';
import {baselineContent, clearContentCache} from '@/lib/content-store';
import {fail, json, readJson} from '../_http';
import {buildCurriculumPdf} from '@/lib/curriculum-pdf';
import {courseById, levelLabel, subjectLabel, durationLabel} from '@/lib/taxonomy';
export const dynamic = 'force-dynamic';

/** Makes a publish or withdrawal visible straight away on this instance (other instances catch up within the cache window). */
function refresh(courseId: string) { clearContentCache(); revalidatePath('/school/courses/' + courseId); revalidatePath('/school/programmes', 'layout'); revalidatePath('/school'); }

// Content studio. Internal; every operation re-checks permission (and trainer course scope) in the service layer.
export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const url = new URL(request.url), op = url.searchParams.get('op'), id = (url.searchParams.get('id') || '').slice(0, 100), db = database(), actor = await sessionActor();
    if (op === 'courses') return json({courses: await listStudioCourses(db, actor)});
    if (op === 'versions') return json({versions: await listVersions(db, actor, id)});
    if (op === 'version') return json({version: await getVersion(db, actor, id)});
    if (op === 'pdf') {   // the curriculum as a shareable PDF; same permission check as viewing the version
      const v: any = await getVersion(db, actor, id), sc = courseById(v.course_id);
      const bytes = await buildCurriculumPdf({title: v.course_title, version: v.version, body: v.body, level: sc ? levelLabel(sc.level) : undefined, subject: sc ? subjectLabel(sc.subject) : undefined, duration: durationLabel(v.body?.weeks?.length ?? 0)});
      const name = String(v.course_title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
      return new Response(bytes as any, {headers: {'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="adivas-${name}-curriculum.pdf"`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff'}});
    }
    if (op === 'editors') return json(await courseEditors(db, actor, id));
    if (op === 'due') return json({due: await dueForReview(db, actor)});
    return json({error: 'Unknown operation.'}, 400);
  } catch (e) { return fail(e); }
}

export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const b = await readJson(request, MAX_BODY_BYTES + 50_000), db = database(), actor = await sessionActor(), s = (v: unknown, n = 100) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
    switch (s(b.action, 30)) {
      case 'start': return json(await startDraft(db, actor, s(b.courseId), baselineContent, s(b.fromVersionId) || undefined));
      case 'save': return json(await saveDraft(db, actor, s(b.id), {body: b.body, changeSummary: b.changeSummary, sources: b.sources, expectedUpdated: b.expectedUpdated}));
      case 'submit': return json(await submitForReview(db, actor, s(b.id)));
      case 'review': return json(await reviewVersion(db, actor, s(b.id), b.approve === true, b.note));
      case 'publish': { const r = await publishVersion(db, actor, s(b.id)); refresh(r.courseId); return json(r); }
      case 'flag': return json(await flagForReview(db, actor, s(b.courseId)));
      case 'archive': { const r = await archiveVersion(db, actor, s(b.id), b.confirm === true); refresh(r.courseId); return json(r); }
      case 'editor': return json(await setCourseEditor(db, actor, s(b.courseId), s(b.trainerId), b.enabled !== false));
      default: return json({error: 'Unknown operation.'}, 400);
    }
  } catch (e) { return fail(e); }
}
