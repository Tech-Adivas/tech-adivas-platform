import {readFile, readdir} from 'node:fs/promises';
import path from 'node:path';
import {validateUnit, type Unit} from './interactive';

/** Loads interactive units shipped with the app (content/interactive/<course>/<unit>.json). Ids are checked before any path is built. */
const SAFE = /^[a-z0-9][a-z0-9-]{0,60}$/;
const root = () => path.join(process.cwd(), 'content', 'interactive');

export async function loadUnit(courseId: string, unitId: string): Promise<Unit | null> {
  if (!SAFE.test(courseId) || !SAFE.test(unitId)) return null;
  try {
    const u = JSON.parse(await readFile(path.join(root(), courseId, unitId + '.json'), 'utf8'));
    return validateUnit(u, {courseId}).length || u.id !== unitId ? null : u as Unit;   // an invalid file is never served
  } catch { return null; }
}

/** The unit ids of a course, in week order, with their titles. Invalid files are skipped. */
export async function listUnits(courseId: string): Promise<{id: string; week: number; title: string; minutes: number}[]> {
  if (!SAFE.test(courseId)) return [];
  let names: string[] = [];
  try { names = (await readdir(path.join(root(), courseId))).filter(n => n.endsWith('.json')); } catch { return []; }
  const out = [];
  for (const n of names) { const u = await loadUnit(courseId, n.replace(/\.json$/, '')); if (u) out.push({id: u.id, week: u.week, title: u.title, minutes: u.minutes}); }
  return out.sort((a, b) => a.week - b.week || a.title.localeCompare(b.title));
}
