import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {publicCourseById} from './taxonomy';
import {listedProgrammes} from './programmes';
import {modeLabel} from './batch-labels';

/**
 * What the home page hero shows under the headline: what is running now, what is open or scheduled next, and the planned programme.
 * Courses come from real batches (running, open or planned) of courses that are public on the school site; a programme is always "planned"
 * because programmes have no batch records yet. Nothing here names a person, a fee or a seat count.
 */
export type Intake = {kind: 'course' | 'programme'; title: string; href: string; status: 'ongoing' | 'scheduled' | 'planned'; when: string; mode?: string};

const IST = 'Asia/Kolkata';
const day = (ms: number) => new Date(ms).toLocaleDateString('en-IN', {timeZone: IST, day: 'numeric', month: 'short'});
const month = (ms: number) => new Date(ms).toLocaleDateString('en-IN', {timeZone: IST, month: 'long', year: 'numeric'});
const short = (t: string) => t.split(' - ')[0].replace(/ with GenAI$/i, ' + GenAI');

export async function heroIntakes(db: Db | null, now = Date.now(), max = 4): Promise<Intake[]> {
  const courses: Intake[] = [];
  if (db) {
    try {
      const rows = (await db.prepare("SELECT course_id,mode,starts_on,status FROM batches WHERE status IN ('running','open','planned') AND (status='running' OR starts_on>=?) ORDER BY starts_on").bind(now - 86_400_000).all<any>()).results;
      const seen = new Set<string>(), rank = {running: 0, open: 1, planned: 2} as Record<string, number>;
      for (const r of [...rows].sort((a, b) => rank[a.status] - rank[b.status] || (a.status === 'running' ? Number(b.starts_on) - Number(a.starts_on) : Number(a.starts_on) - Number(b.starts_on)))) {
        const c = publicCourseById(r.course_id); if (!c || seen.has(c.id)) continue; seen.add(c.id);
        const at = Number(r.starts_on);
        courses.push(r.status === 'running' ? {kind: 'course', title: short(c.title), href: '/school/courses/' + c.id, status: 'ongoing', when: 'Started ' + day(at), mode: modeLabel(r.mode)}
          : r.status === 'open' ? {kind: 'course', title: short(c.title), href: '/school/courses/' + c.id, status: 'scheduled', when: 'Starts ' + day(at), mode: modeLabel(r.mode)}
          : {kind: 'course', title: short(c.title), href: '/school/courses/' + c.id, status: 'planned', when: 'Planned for ' + month(at), mode: modeLabel(r.mode)});
      }
    } catch { /* the hero still shows the programme when the database is unreachable */ }
  }
  const programmes: Intake[] = listedProgrammes.map(p => ({kind: 'programme', title: p.title, href: '/school/programmes/' + p.slug, status: 'planned', when: 'Intake dates confirmed by a counsellor'}));
  const room = Math.max(0, max - Math.min(programmes.length, 1));      // always leave a place for the planned programme
  return [...courses.slice(0, room), ...programmes.slice(0, max - Math.min(courses.length, room))].slice(0, max);
}
