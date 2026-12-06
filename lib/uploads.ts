import {createHash} from 'node:crypto';
import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied, audit, can, requirePermission, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import type {Storage} from './storage';
import {scanFile} from './scan';
import {cleanWork, isPendingConflict, submissionContext, submissionStatement, notifySubmission} from './learning';

/**
 * Secure uploads for assignment work. Defence in depth, because the browser cannot be trusted:
 *  - an allowlist of types, checked by file CONTENT (magic bytes), never by the name or the browser's claimed type;
 *  - Office documents and zip files are opened (central directory only) to refuse macros, executables, path tricks and zip bombs;
 *  - size, count and per-learner quota limits; filenames are sanitised and storage keys are random;
 *  - optional ClamAV scanning; private storage; every download is authorised against the database and sent as an attachment.
 */
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_FILES = 5;
export const MAX_TOTAL_BYTES = 25 * 1024 * 1024;
export const LEARNER_QUOTA_BYTES = 200 * 1024 * 1024;

type Kind = {mime: string; check: (b: Uint8Array, ext: string) => string | null; inline?: boolean};
const starts = (b: Uint8Array, sig: number[]) => sig.every((v, i) => b[i] === v);
const text = (b: Uint8Array) => {
  if (b.includes(0)) return 'This looks like a binary file, not text.';
  try { new TextDecoder('utf-8', {fatal: true}).decode(b); } catch { return 'Text files must be saved as UTF-8.'; }
  return null;
};
const bytesContain = (b: Uint8Array, needle: string) => Buffer.from(b).includes(needle, 0, 'latin1');
const office = (dir: string) => (b: Uint8Array) => {
  if (!starts(b, [0x50, 0x4b, 3, 4])) return 'This is not a valid Office document.';
  if (!bytesContain(b, '[Content_Types].xml') || !bytesContain(b, dir)) return 'This is not a valid Office document of that type.';
  if (bytesContain(b, 'vbaProject.bin')) return 'Documents with macros are not accepted. Save a copy without macros.';
  return zipInspect(b);
};

const textTypes = ['txt', 'md', 'csv', 'json', 'py', 'java', 'js', 'ts', 'c', 'cpp', 'cs', 'html', 'css', 'sql'];
export const allowed: Record<string, Kind> = {
  pdf: {mime: 'application/pdf', check: b => starts(b, [0x25, 0x50, 0x44, 0x46, 0x2d]) ? null : 'This is not a valid PDF.'},
  png: {mime: 'image/png', inline: true, check: b => starts(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) ? null : 'This is not a valid PNG image.'},
  jpg: {mime: 'image/jpeg', inline: true, check: b => starts(b, [0xff, 0xd8, 0xff]) ? null : 'This is not a valid JPEG image.'},
  jpeg: {mime: 'image/jpeg', inline: true, check: b => starts(b, [0xff, 0xd8, 0xff]) ? null : 'This is not a valid JPEG image.'},
  docx: {mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', check: office('word/')},
  xlsx: {mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', check: office('xl/')},
  pptx: {mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', check: office('ppt/')},
  // A Power BI project file is a zip package. It is inspected like any zip (no executables, no path traversal, no bombs) and is never opened or run here.
  pbix: {mime: 'application/octet-stream', check: b => starts(b, [0x50, 0x4b, 3, 4]) ? zipInspect(b) : 'This is not a valid Power BI project (.pbix) file.'},
  zip: {mime: 'application/zip', check: b => starts(b, [0x50, 0x4b, 3, 4]) || starts(b, [0x50, 0x4b, 5, 6]) ? zipInspect(b) : 'This is not a valid zip file.'},
  ...Object.fromEntries(textTypes.map(e => [e, {mime: e === 'csv' ? 'text/csv' : 'text/plain', check: text}])),
};
export const allowedExtensions = Object.keys(allowed);

const dangerous = /\.(exe|dll|bat|cmd|com|scr|msi|ps1|vbs|vbe|wsf|jar|lnk|hta|cpl|sys|reg|app|pif|apk)$/i;
/** Reads the zip central directory (names and sizes only) and refuses traversal, executables and bombs. Returns a message or null. */
export function zipInspect(b: Uint8Array): string | null {
  const buf = Buffer.from(b.buffer, b.byteOffset, b.byteLength);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) return 'This zip file is damaged or incomplete.';
  const count = buf.readUInt16LE(eocd + 10);
  let off = buf.readUInt32LE(eocd + 16), total = 0, compressed = 0;
  if (count === 0) return 'This zip file is empty.';
  if (count > 1000) return 'This zip file has too many files (limit 1000).';
  for (let i = 0; i < count; i++) {
    if (off + 46 > buf.length || buf.readUInt32LE(off) !== 0x02014b50) return 'This zip file is damaged.';
    const comp = buf.readUInt32LE(off + 20), size = buf.readUInt32LE(off + 24), n = buf.readUInt16LE(off + 28), x = buf.readUInt16LE(off + 30), c = buf.readUInt16LE(off + 32);
    const name = buf.subarray(off + 46, off + 46 + n).toString('utf8');
    if (name.startsWith('/') || name.includes('..') || /^[a-z]:/i.test(name)) return 'This zip file contains unsafe file paths.';
    if (dangerous.test(name)) return 'Zip files containing programs or scripts (for example .exe or .bat) are not accepted.';
    total += size; compressed += comp;
    off += 46 + n + x + c;
  }
  if (total > 100 * 1024 * 1024 || (compressed > 0 && total / compressed > 200)) return 'This zip file expands to an unreasonable size.';
  return null;
}

export const sanitizeName = (raw: string) => {
  const base = String(raw).split(/[\\/]/).pop() || '';
  // Keep letters, combining marks (needed for Tamil and other Indic scripts), digits and a few safe symbols.
  const clean = base.normalize('NFKC').replace(/[^\p{L}\p{M}\p{N} ._()+-]/gu, '_').replace(/\s+/g, ' ').replace(/^[.\s]+/, '').trim().slice(-100);
  return clean || 'file';
};
const extOf = (name: string) => (name.includes('.') ? name.split('.').pop()!.toLowerCase() : '');

export type RawFile = {name: string; bytes: Uint8Array};
export type PreparedFile = {id: string; name: string; ext: string; mime: string; size: number; sha256: string; scan: 'clean' | 'unscanned'; bytes: Uint8Array; key: string};

export async function prepareFiles(raw: RawFile[]): Promise<Omit<PreparedFile, 'key'>[]> {
  if (!raw.length) return [];
  if (raw.length > MAX_FILES) throw new Denied(400, `Attach at most ${MAX_FILES} files.`);
  if (raw.reduce((a, f) => a + f.bytes.length, 0) > MAX_TOTAL_BYTES) throw new Denied(400, 'The files are too large together (limit 25 MB).');
  const out = [];
  for (const f of raw) {
    const name = sanitizeName(f.name), ext = extOf(name), kind = allowed[ext];
    if (!kind) throw new Denied(400, `"${name}": this file type is not accepted. Allowed: ${allowedExtensions.join(', ')}.`);
    if (f.bytes.length === 0) throw new Denied(400, `"${name}" is empty.`);
    if (f.bytes.length > MAX_FILE_BYTES) throw new Denied(400, `"${name}" is larger than 10 MB.`);
    const problem = kind.check(f.bytes, ext);
    if (problem) throw new Denied(400, `"${name}": ${problem}`);
    let scan;
    try { scan = await scanFile(f.bytes); } catch { throw new Denied(503, 'Files cannot be checked right now. Please try again shortly.'); }
    if (scan.status === 'infected') throw new Denied(400, `"${name}" was rejected by the virus scanner.`);
    out.push({id: crypto.randomUUID(), name, ext, mime: kind.mime, size: f.bytes.length, sha256: createHash('sha256').update(f.bytes).digest('hex'), scan: scan.status as 'clean' | 'unscanned', bytes: f.bytes});
  }
  return out;
}

export async function usedBytes(db: Db, ownerId: string) {
  return Number((await db.prepare('SELECT COALESCE(sum(size),0)::bigint AS n FROM files WHERE owner_id=? AND deleted_at IS NULL').bind(ownerId).first<{n: number}>())!.n);
}

/** Submits work with optional attachments. Checks first, stores objects, then writes the submission and file rows in one transaction. */
export async function submitWorkWithFiles(db: Db, storage: Storage | null, actor: Actor | null, assignmentId: string, content: unknown, raw: RawFile[], now = Date.now()) {
  if (raw.length && !storage) throw new Denied(503, 'File uploads are not available right now. You can still submit your work as text.');
  const c = await submissionContext(db, actor, assignmentId, now);
  const note = cleanWork(content, raw.length > 0);
  const files = await prepareFiles(raw);
  if (!files.length && !note) throw new Denied(400, 'Write your work or attach a file.');
  if (files.length && await usedBytes(db, c.actor.id) + files.reduce((a, f) => a + f.size, 0) > LEARNER_QUOTA_BYTES) throw new Denied(409, 'You have reached your storage limit. Ask your trainer to remove old files.');
  const subId = crypto.randomUUID(), stored: string[] = [];
  const keyed = files.map(f => ({...f, key: `submissions/${assignmentId}/${c.actor.id}/${f.id}`}));
  try {
    for (const f of keyed) { await storage!.put(f.key, f.bytes, f.mime); stored.push(f.key); }
  } catch (e) {
    await Promise.allSettled(stored.map(k => storage!.delete(k)));
    throw new Denied(503, 'We could not store your files. Please try again.');
  }
  try {
    await db.batch([submissionStatement(db, c, subId, note, now), ...keyed.map(f => db.prepare('INSERT INTO files(id,owner_id,context,context_id,name,mime,size,sha256,storage_key,scan,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)').bind(f.id, c.actor.id, 'assignment_submission', subId, f.name, f.mime, f.size, f.sha256, f.key, f.scan, now))]);
  } catch (e: any) {
    await Promise.allSettled(stored.map(k => storage!.delete(k)));                   // no orphaned objects when the database refuses
    if (isPendingConflict(e)) throw new Denied(409, 'Your last submission is still waiting for your trainer.');
    throw e;
  }
  await audit(db, actor!, 'assignment-submit', `${subId}:${files.length} files`);
  await notifySubmission(db, c, subId, now);
  return {id: subId, attempt: c.attempt, late: c.late, files: keyed.map(f => ({id: f.id, name: f.name, size: f.size}))};
}

/** Staff upload of a teaching file (worksheet, slides, dataset) for a course. Trainers only for courses they teach. */
export async function uploadCourseAsset(db: Db, storage: Storage | null, actor: Actor | null, courseId: string, raw: RawFile) {
  await requirePermission(db, actor, 'content.edit');
  if (!await db.prepare('SELECT 1 AS ok FROM courses WHERE id=?').bind(courseId).first()) throw new Denied(404, 'Course not found.');
  if (actor!.role === 'trainer' && !await db.prepare('SELECT 1 AS ok FROM teaching WHERE staff_id=? AND course_id=?').bind(actor!.id, courseId).first()) throw new Denied(403, 'This course is outside your assignment.');
  if (!storage) throw new Denied(503, 'File uploads are not available right now.');
  const [f] = await prepareFiles([raw]);
  if (!f) throw new Denied(400, 'Choose a file.');
  const key = `course-assets/${courseId}/${f.id}`;
  try { await storage.put(key, f.bytes, f.mime); } catch { throw new Denied(503, 'We could not store the file. Please try again.'); }
  try {
    await db.prepare('INSERT INTO files(id,owner_id,context,context_id,name,mime,size,sha256,storage_key,scan,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)').bind(f.id, actor!.id, 'course_asset', courseId, f.name, f.mime, f.size, f.sha256, key, f.scan, Date.now()).run();
  } catch (e) { await storage.delete(key).catch(() => {}); throw e; }
  await audit(db, actor!, 'course-asset-upload', `${courseId}:${f.id}`);
  return {id: f.id, name: f.name, size: f.size};
}

/** Staff who may manage a course's teaching files: content editors, and trainers only for courses they teach. */
async function assetEditor(db: Db, actor: Actor | null, courseId: string) {
  await requirePermission(db, actor, 'content.edit');
  if (actor!.role === 'trainer' && !await db.prepare('SELECT 1 AS ok FROM teaching WHERE staff_id=? AND course_id=?').bind(actor!.id, courseId).first()) throw new Denied(403, 'This course is outside your assignment.');
}
async function assetRow(db: Db, actor: Actor | null, fileId: string) {
  const f = await db.prepare("SELECT id,context_id,storage_key,name FROM files WHERE id=? AND context='course_asset' AND deleted_at IS NULL").bind(fileId).first<any>();
  if (!f) throw new Denied(404, 'File not found.');
  await assetEditor(db, actor, f.context_id);
  return f;
}

export async function listCourseAssets(db: Db, actor: Actor | null, courseId: string) {
  await assetEditor(db, actor, courseId);
  return (await db.prepare("SELECT f.id,f.name,f.size,f.created,s.name AS by FROM files f JOIN students s ON s.id=f.owner_id WHERE f.context='course_asset' AND f.context_id=? AND f.deleted_at IS NULL ORDER BY f.created DESC LIMIT 200").bind(courseId).all<any>()).results;
}

/** Replaces the content of a teaching file. The file id stays the same, so every lesson that links to it keeps working and learners get the new version. */
export async function replaceCourseAsset(db: Db, storage: Storage | null, actor: Actor | null, fileId: string, raw: RawFile) {
  const old = await assetRow(db, actor, fileId);
  if (!storage) throw new Denied(503, 'File uploads are not available right now.');
  const [f] = await prepareFiles([raw]);
  if (!f) throw new Denied(400, 'Choose a file.');
  const key = `course-assets/${old.context_id}/${f.id}`;   // a fresh key: the old object is removed only after the row points at the new one
  try { await storage.put(key, f.bytes, f.mime); } catch { throw new Denied(503, 'We could not store the file. Please try again.'); }
  try { await db.prepare('UPDATE files SET name=?,mime=?,size=?,sha256=?,storage_key=?,scan=? WHERE id=?').bind(f.name, f.mime, f.size, f.sha256, key, f.scan, fileId).run(); }
  catch (e) { await storage.delete(key).catch(() => {}); throw e; }
  await storage.delete(old.storage_key).catch(() => {});
  await audit(db, actor!, 'course-asset-replace', `${old.context_id}:${fileId}`);
  return {id: fileId, name: f.name, size: f.size};
}

/** Removes a teaching file: the stored object is deleted and the file stops being offered. Lessons that still link to it show nothing to download. */
export async function deleteCourseAsset(db: Db, storage: Storage | null, actor: Actor | null, fileId: string, now = Date.now()) {
  const f = await assetRow(db, actor, fileId);
  if (!storage) throw new Denied(503, 'File storage is not available right now.');
  await db.prepare('UPDATE files SET deleted_at=? WHERE id=?').bind(now, fileId).run();
  let removed = true; try { await storage.delete(f.storage_key); } catch { removed = false; }
  await audit(db, actor!, 'course-asset-delete', `${f.context_id}:${fileId}`);
  return {ok: true, objectRemoved: removed};
}

/** Authorises and returns a file. Owners can open their own files; reviewers only files for courses they review. Everyone else gets not-found. */
export async function openFile(db: Db, storage: Storage | null, actor: Actor | null, fileId: string) {
  if (!actor) throw new Denied(403, 'Sign in to continue.');
  const f = await db.prepare(`SELECT f.id,f.name,f.mime,f.size,f.storage_key,f.owner_id,f.context,f.context_id,a.course_id,wi.course_id AS work_course,ws.student_id AS work_student FROM files f
      LEFT JOIN assignment_submissions s ON f.context='assignment_submission' AND s.id=f.context_id LEFT JOIN assignments a ON a.id=s.assignment_id
      LEFT JOIN work_submissions ws ON f.context='work_submission' AND ws.id=f.context_id LEFT JOIN work_items wi ON wi.id=ws.item_id WHERE f.id=? AND f.deleted_at IS NULL`).bind(fileId).first<any>();
  let allowedToOpen = !!f && f.owner_id === actor.id;
  let staffAccess = false;
  const asset = !!f && f.context === 'course_asset';
  if (asset && !allowedToOpen) {
    // Teaching files: staff who may edit that course, and learners enrolled in it. Nobody else.
    const cid = f.context_id as string;
    if (await can(db, actor, 'content.edit')) allowedToOpen = actor.role !== 'trainer' || !!await db.prepare('SELECT 1 AS ok FROM teaching WHERE staff_id=? AND course_id=?').bind(actor.id, cid).first();
    if (!allowedToOpen && actor.role === 'learner') allowedToOpen = !!await db.prepare('SELECT 1 AS ok FROM enrolments WHERE student_id=? AND course_id=? AND active=1').bind(actor.id, cid).first();
  }
  if (f && !asset && !allowedToOpen && f.course_id && await can(db, actor, 'assignments.review')) {
    allowedToOpen = actor.role !== 'trainer' || !!await db.prepare('SELECT 1 AS ok FROM teaching WHERE staff_id=? AND course_id=?').bind(actor.id, f.course_id).first();
    staffAccess = allowedToOpen;
  }
  if (f && f.context === 'work_submission' && !allowedToOpen && f.work_course && await can(db, actor, 'assignments.review')) {
    // A learner's submitted work: reviewers for that course; a trainer only for learners in their own batches.
    allowedToOpen = actor.role !== 'trainer' || !!await db.prepare("SELECT 1 AS ok FROM batch_members m JOIN batches b ON b.id=m.batch_id WHERE m.student_id=? AND b.course_id=? AND b.trainer_id=? AND m.status IN ('active','completed')").bind(f.work_student, f.work_course, actor.id).first();
    staffAccess = allowedToOpen;
  }
  if (!f || !allowedToOpen) throw new Denied(404, 'File not found.');
  if (!storage) throw new Denied(503, 'File storage is not available right now.');
  const bytes = await storage.get(f.storage_key);
  if (!bytes) throw new Denied(404, 'File not found.');
  if (staffAccess) await audit(db, actor, 'file-download', f.id);
  const ext = extOf(f.name);
  return {name: f.name as string, mime: f.mime as string, bytes, inline: !!allowed[ext]?.inline};
}
