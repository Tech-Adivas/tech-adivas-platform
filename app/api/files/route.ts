import {database, sessionActor, limited} from '@tech-adivas-tass/platform-kit/lib/security';
import {sameOrigin} from '@tech-adivas-tass/platform-kit/lib/origin';
import {storageFromEnv} from '@/lib/storage';
import {submitWorkWithFiles, uploadCourseAsset, listCourseAssets, replaceCourseAsset, deleteCourseAsset, openFile, allowedExtensions, MAX_FILES, MAX_FILE_BYTES, MAX_TOTAL_BYTES} from '@/lib/uploads';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {submitWork} from '@/lib/work';
import {uploadProgrammeBrochure, removeProgrammeBrochure, brochureInfo, brochureBytes} from '@/lib/brochure-store';
import {readBrochure} from '@/lib/brochure';
import {programmeByCode} from '@/lib/programme-content';
import {fail, json} from '../_http';
export const dynamic = 'force-dynamic';

const MAX_BODY = MAX_TOTAL_BYTES + 512 * 1024;      // files plus form overhead

// Assignment work with optional attachments (multipart). Checks the declared size first, then re-checks every file by its content.
export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    if (!sameOrigin(request)) throw new Denied(403, 'Request origin is not allowed.');
    if (!request.headers.get('content-type')?.startsWith('multipart/form-data')) throw new Denied(400, 'Use a form upload.');
    const declared = Number(request.headers.get('content-length') || 0);
    if (!declared || declared > MAX_BODY) throw new Denied(400, 'The upload is too large. Attach up to 5 files, 10 MB each and 25 MB in total.');
    const actor = await sessionActor();
    if (!actor) throw new Denied(403, 'Sign in to continue.');
    if (await limited('upload:' + actor.id, 40, 3600000)) throw new Denied(429, 'Too many uploads. Please try again later.');
    const form = await request.formData();
    const files = [];
    for (const v of form.getAll('files')) if (typeof v !== 'string' && v.size > 0) files.push({name: v.name, bytes: new Uint8Array(await v.arrayBuffer())});
    if (form.get('brochureFor')) {                    // academic staff upload or replace a programme brochure (PDF)
      if (files.length !== 1) throw new Denied(400, 'Choose one PDF file.');
      return json(await uploadProgrammeBrochure(database(), storageFromEnv(), actor, String(form.get('brochureFor')).slice(0, 60), files[0]));
    }
    if (form.get('replaceId')) {                      // staff replace the content of a teaching file, keeping its id
      if (files.length !== 1) throw new Denied(400, 'Choose one file.');
      return json(await replaceCourseAsset(database(), storageFromEnv(), actor, String(form.get('replaceId')).slice(0, 100), files[0]));
    }
    if (form.get('courseId')) {                       // staff teaching file for a course (one at a time)
      if (files.length !== 1) throw new Denied(400, 'Choose one file.');
      return json(await uploadCourseAsset(database(), storageFromEnv(), actor, String(form.get('courseId')).slice(0, 100), files[0]));
    }
    if (form.get('workId')) {                         // a learner submitting student work with one file (needs a bucket and a working virus scanner)
      return json(await submitWork(database(), storageFromEnv(), actor, String(form.get('workId')).slice(0, 100), {body: form.get('body'), link: form.get('link')}, files));
    }
    throw new Denied(404, 'Written submissions have been retired. Use quiz assessments.');
  } catch (e) { return fail(e); }
}

/** Authorised download. Always an attachment (images may be shown inline), with headers that stop the browser from interpreting the content. */
export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const p = new URL(request.url).searchParams;
    if (p.get('op') === 'limits') return json({extensions: allowedExtensions, maxFiles: MAX_FILES, maxFileBytes: MAX_FILE_BYTES, maxTotalBytes: MAX_TOTAL_BYTES, enabled: !!storageFromEnv()});
    if (p.get('op') === 'brochure-file') {       // academic staff download the brochure visitors currently get
      const code = String(p.get('code') || '').slice(0, 60); await brochureInfo(database(), await sessionActor(), code);
      const slug = programmeByCode(code)!.slug, bytes = await brochureBytes(database(), storageFromEnv(), code, () => readBrochure(slug));
      if (!bytes) throw new Denied(404, 'There is no brochure to download.');
      return new Response(bytes as any, {headers: {'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="adivas-${slug}-brochure.pdf"`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff'}});
    }
    if (p.get('op') === 'brochure') return json(await brochureInfo(database(), await sessionActor(), String(p.get('code') || '').slice(0, 60)));
    if (p.get('op') === 'assets') return json({files: await listCourseAssets(database(), await sessionActor(), String(p.get('courseId') || '').slice(0, 100))});
    const f = await openFile(database(), storageFromEnv(), await sessionActor(), String(p.get('id') || '').slice(0, 100));
    const ascii = f.name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
    return new Response(f.bytes as any, {headers: {
      'Content-Type': f.mime, 'Content-Length': String(f.bytes.length),
      'Content-Disposition': `${f.inline ? 'inline' : 'attachment'}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(f.name)}`,
      'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store', 'Content-Security-Policy': "default-src 'none'; sandbox",
    }});
  } catch (e) { return fail(e); }
}

/** Staff delete a teaching file (same origin, signed in, and allowed to edit that course). */
export async function DELETE(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    if (!sameOrigin(request)) throw new Denied(403, 'Request origin is not allowed.');
    const actor = await sessionActor();
    if (!actor) throw new Denied(403, 'Sign in to continue.');
    const q = new URL(request.url).searchParams;
    if (q.get('brochure')) return json(await removeProgrammeBrochure(database(), storageFromEnv(), actor, String(q.get('brochure')).slice(0, 60)));
    return json(await deleteCourseAsset(database(), storageFromEnv(), actor, String(q.get('id') || '').slice(0, 100)));
  } catch (e) { return fail(e); }
}
