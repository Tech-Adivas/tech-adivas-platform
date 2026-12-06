import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {publicCourses, durationLabel} from './taxonomy';
import {loadCourseContent} from './course-content-server';
import {norm} from './course-search';
import {SKILLS, skillsInAdvert, matchSkills, bestCourses, type TaughtEntry, type SkillMatch} from './skill-index';
import {openBatchesFor} from './ops';
import {rupees, FEE_NOTE_SHORT} from './fee-format';
import {countEvent} from './ask';

/**
 * Job-advert check for "Ask ADIVAS". The advert is read by a fixed skill dictionary, not by an AI, so nothing from it is sent anywhere or stored:
 * only the dictionary skills that appeared are counted, with whether a course teaches them. The answer says plainly which skills are not taught.
 */
export const MIN_ADVERT = 25;
export const MAX_ADVERT = 6000;

let cached: Map<string, TaughtEntry[]> | null = null;
/** Where each skill is taught: course topics, module titles, weekly titles and weekly theory points of every public course. Built once. */
export function taughtIndex(): Map<string, TaughtEntry[]> {
  if (cached) return cached;
  const index = new Map<string, TaughtEntry[]>();
  for (const c of publicCourses) {
    const content = loadCourseContent(c.id);
    const units: {text: string; unit: string; week?: number}[] = [{text: [c.title, ...c.topics].join(' . '), unit: 'Course topics'}];
    for (const m of content?.modules ?? []) units.push({text: m.title, unit: m.title});
    for (const w of content?.weeks ?? []) units.push({text: [w.title, ...(w.theory ?? [])].join(' . '), unit: w.title, week: w.n});
    for (const s of SKILLS) {
      const u = units.find(x => { const hay = ' ' + norm(x.text) + ' '; return s.aliases.some(a => hay.includes(' ' + a + ' ')); });
      if (u) { const list = index.get(s.skill) ?? []; list.push({courseId: c.id, courseTitle: c.title, weeks: c.weeks, unit: u.unit, week: u.week, named: u.unit === 'Course topics'}); index.set(s.skill, list); }
    }
  }
  // A course named for the skill comes first, then one that teaches it in a weekly unit; shorter courses before longer ones.
  for (const list of index.values()) list.sort((a, b) => (a.named ? 0 : 1) - (b.named ? 0 : 1) || a.weeks - b.weeks);
  return (cached = index);
}

export type XrayResult = {
  recognised: number; covered: number; matches: SkillMatch[]; notTaught: string[];
  route: {courseId: string; courseTitle: string; duration: string; fee: string | null; covers: string[]}[];
  batches: {courseTitle: string; courseId: string; startsOn: number; seatsLeft: number; mode: string}[];
  summary: string; share: string;
};

const day = (ms: number) => new Date(ms).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long', year: 'numeric'});

export async function xrayAdvert(db: Db, text: unknown, fees: Record<string, number>, now = Date.now()): Promise<XrayResult> {
  const ad = typeof text === 'string' ? text.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim() : '';
  if (ad.length < MIN_ADVERT) throw new Denied(400, 'Paste the job advert, or at least its requirements and skills.');
  if (ad.length > MAX_ADVERT) throw new Denied(400, `Please paste up to ${MAX_ADVERT} characters: the requirements section is enough.`);
  const found = skillsInAdvert(ad), matches = matchSkills(found, taughtIndex());
  const covered = matches.filter(m => m.taught.length), notTaught = matches.filter(m => !m.taught.length).map(m => m.skill);
  const route = bestCourses(matches).map(r => ({courseId: r.courseId, courseTitle: r.courseTitle, weeks: r.weeks, covers: r.covers}));
  const routeOut = route.map(r => ({courseId: r.courseId, courseTitle: r.courseTitle, duration: durationLabel(r.weeks), fee: fees[r.courseId] ? rupees(fees[r.courseId]) : null, covers: r.covers}));
  const rank = (id: string) => { const i = route.findIndex(r => r.courseId === id); return i < 0 ? 99 : i; };   // a skill is shown under the suggested course that teaches it
  let batches: XrayResult['batches'] = [];
  try { batches = (await openBatchesFor(db, route.map(r => r.courseId), now)).slice(0, 3).map(b => ({courseTitle: b.course_title, courseId: b.course_id, startsOn: b.starts_on, seatsLeft: b.seats_left, mode: b.mode})); } catch { batches = []; }
  try { for (const m of matches) await db.prepare('INSERT INTO skill_lookups(day,skill,covered,n) VALUES(?,?,?,1) ON CONFLICT(day,skill) DO UPDATE SET n=skill_lookups.n+1, covered=EXCLUDED.covered').bind(new Date(now + 19_800_000).toISOString().slice(0, 10), m.skill.slice(0, 60), m.taught.length ? 1 : 0).run(); } catch { /* counting must never break an answer */ }
  await countEvent(db, 'xray', found.length ? 'facts' : 'handoff', now);
  const summary = !found.length
    ? 'I could not recognise any skills in that text. Paste the requirements or skills section of the advert, or ask a counsellor to read it with you.'
    : `This advert names ${found.length} skill${found.length === 1 ? '' : 's'} I recognise. ADIVAS teaches ${covered.length} of them${notTaught.length ? `; we do not teach ${notTaught.join(', ')}` : ''}. This shows what our courses cover; it is not a promise of a job.`;
  const share = found.length ? [
    'Job advert check from ADIVAS School of Future Technologies, Madurai',
    `Skills I recognise: ${found.length}. ADIVAS teaches: ${covered.length}.`,
    ...(route.length ? ['Best-matching courses: ' + route.map(r => `${r.courseTitle} (${durationLabel(r.weeks)}${fees[r.courseId] ? ', course fee ' + rupees(fees[r.courseId]) : ''})`).join('; '), `Course fees are the course fee only${FEE_NOTE_SHORT ? '; ' + FEE_NOTE_SHORT : ''}.`] : []),
    ...(notTaught.length ? ['Not taught here: ' + notTaught.join(', ')] : []),
    'This is a guide to what the courses cover, not a job guarantee. A counsellor confirms batches and fees.',
  ].join('\n') : '';
  return {recognised: found.length, covered: covered.length, matches: matches.map(m => ({...m, taught: [...m.taught].sort((x, y) => rank(x.courseId) - rank(y.courseId)).slice(0, 3)})), notTaught, route: routeOut, batches, summary, share};
}
