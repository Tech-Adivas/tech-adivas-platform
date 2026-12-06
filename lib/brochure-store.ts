import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied, audit, requireAcademicApprover, requirePermission, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import type {Storage} from './storage';
import {prepareFiles, type RawFile} from './uploads';
import {isProgrammeId, programmeByCode} from './programme-content';
import {hasBrochure} from './brochure';

/**
 * Programme brochures uploaded from the Content studio. The brochure that ships with a release (content/brochures/<slug>.pdf) is the fallback;
 * an uploaded one takes precedence, and removing the upload brings the built-in one back. PDF only. Only the academic head and the super
 * administrator can upload or remove, because a brochure is public once a visitor asks for it.
 */
const CONTEXT = 'programme_brochure';
const known = (code: string) => { if (!isProgrammeId(code)) throw new Denied(404, 'Programme not found.'); return programmeByCode(code)!; };

export async function uploadedBrochure(db: Db, code: string) {
  return db.prepare("SELECT f.id,f.name,f.size,f.created,f.storage_key,s.name AS by FROM files f JOIN students s ON s.id=f.owner_id WHERE f.context=? AND f.context_id=? AND f.deleted_at IS NULL ORDER BY f.created DESC LIMIT 1").bind(CONTEXT, code).first<any>();
}

/** What a visitor would get for this programme: the upload, the built-in file, or nothing. */
export async function brochureInfo(db: Db, actor: Actor | null, code: string) {
  await requirePermission(db, actor, 'content.edit'); const p = known(code);
  if (actor!.role === 'trainer') throw new Denied(403, 'Programme brochures are managed by academic staff.');
  const up = await uploadedBrochure(db, code);
  return up ? {source: 'upload' as const, name: up.name as string, size: Number(up.size), created: Number(up.created), by: up.by as string, builtIn: hasBrochure(p.slug)}
    : {source: hasBrochure(p.slug) ? 'built-in' as const : 'none' as const, builtIn: hasBrochure(p.slug)};
}

export async function uploadProgrammeBrochure(db: Db, storage: Storage | null, actor: Actor | null, code: string, raw: RawFile) {
  await requirePermission(db, actor, 'content.publish'); requireAcademicApprover(actor); const p = known(code);
  if (!storage) throw new Denied(503, 'File uploads are not available right now.');
  if (!/\.pdf$/i.test(raw.name)) throw new Denied(400, 'The brochure must be a PDF file.');
  const [f] = await prepareFiles([raw]);
  if (!f) throw new Denied(400, 'Choose a file.');
  const key = `programme-brochures/${p.slug}/${f.id}`;
  try { await storage.put(key, f.bytes, f.mime); } catch { throw new Denied(503, 'We could not store the file. Please try again.'); }
  const before = await uploadedBrochure(db, code), now = Date.now();
  try {
    await db.batch([
      db.prepare('INSERT INTO files(id,owner_id,context,context_id,name,mime,size,sha256,storage_key,scan,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)').bind(f.id, actor!.id, CONTEXT, code, f.name, f.mime, f.size, f.sha256, key, f.scan, now),
      db.prepare('UPDATE files SET deleted_at=? WHERE context=? AND context_id=? AND deleted_at IS NULL AND id<>?').bind(now, CONTEXT, code, f.id),
    ]);
  } catch (e) { await storage.delete(key).catch(() => {}); throw e; }
  if (before) await storage.delete(before.storage_key).catch(() => {});
  await audit(db, actor!, 'programme-brochure-upload', `${code}:${f.id}`);
  return {name: f.name, size: f.size};
}

/** Removes the uploaded brochure; the one built into the release (if any) is served again. */
export async function removeProgrammeBrochure(db: Db, storage: Storage | null, actor: Actor | null, code: string, now = Date.now()) {
  await requirePermission(db, actor, 'content.publish'); requireAcademicApprover(actor); known(code);
  const up = await uploadedBrochure(db, code);
  if (!up) throw new Denied(404, 'There is no uploaded brochure to remove.');
  await db.prepare('UPDATE files SET deleted_at=? WHERE id=?').bind(now, up.id).run();
  let removed = true; try { if (storage) await storage.delete(up.storage_key); else removed = false; } catch { removed = false; }
  await audit(db, actor!, 'programme-brochure-remove', `${code}:${up.id}`);
  return {ok: true, objectRemoved: removed};
}

/** For the public route: the PDF bytes to send, uploaded first, then the built-in file. */
export async function brochureBytes(db: Db, storage: Storage | null, code: string, readBuiltIn: () => Buffer | null): Promise<Uint8Array | null> {
  const up = await uploadedBrochure(db, code);
  if (up && storage) { const b = await storage.get(up.storage_key).catch(() => null); if (b) return b; }
  const f = readBuiltIn(); return f ? new Uint8Array(f) : null;
}
export async function brochureAvailable(db: Db, code: string, slug: string) { return hasBrochure(slug) || !!(await uploadedBrochure(db, code)); }
