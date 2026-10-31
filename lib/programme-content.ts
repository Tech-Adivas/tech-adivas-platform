import {programmes, type Programme} from './programmes';

/**
 * Programme content for the Content studio. The baseline is the programme in lib/programmes.data.json; a published studio version overrides
 * the editable fields. The fee, code, slug and tier are never part of a studio body, so a version cannot publish a fee or change identity.
 */
export const PROGRAMME_IMMUTABLE = ['code', 'slug', 'tier', 'tierName', 'fee'] as const;
export type ProgrammeBody = Omit<Programme, 'fee'> & {id: string; status?: string; version?: string};

export const isProgrammeId = (id: string) => programmes.some(p => p.code === id);
export const programmeByCode = (id: string) => programmes.find(p => p.code === id);

/** The starting body for a draft: the programme without its fee, tagged with its id. */
export function baselineProgramme(id: string): ProgrammeBody | null {
  const p = programmeByCode(id); if (!p) return null;
  const {fee: _fee, ...rest} = p as Programme & {fee?: number};
  return {...(JSON.parse(JSON.stringify(rest)) as Omit<Programme, 'fee'>), id};
}

const BANNED = /₹|\bfee\b|price|salary|placement|job-ready|professional certificate|first pilot|india's first|guarantee|accredit/i;
const text = (v: unknown, min: number, max: number) => typeof v === 'string' && v.trim().length >= min && v.length <= max;

/** The quality gate for a programme body. Returns a list of problems; an empty list means it may go for review. */
export function validateProgramme(body: any, id: string): string[] {
  const out: string[] = [];
  const base = programmeByCode(id);
  if (!base) return ['This is not a known programme.'];
  if (!body || typeof body !== 'object') return ['The content is not valid.'];
  for (const k of ['code', 'slug', 'tier', 'tierName'] as const) if (body[k] !== (base as any)[k]) out.push(`"${k}" cannot be changed.`);
  if ('fee' in body) out.push('The fee is not part of programme content. Remove "fee".');
  if (!text(body.title, 5, 120)) out.push('Give the programme a title (5 to 120 characters).');
  if (!text(body.tagline ?? '', 0, 160)) out.push('The tagline is too long (160 characters at most).');
  if (!text(body.lede ?? '', 0, 200)) out.push('The one-line summary is too long (200 characters at most).');
  if (!text(body.intro, 40, 1200)) out.push('Write an introduction of 40 to 1,200 characters.');
  if (!text(body.audience, 20, 1200)) out.push('Describe who the programme is for (20 to 1,200 characters).');
  if (!/^\d+ weeks?$/.test(String(body.duration))) out.push('Duration must look like "16 weeks".');
  if (!/^(\d+) weeks? · (\d+) h \((\d+) C \/ (\d+) [SP]\)/.test(String(body.hours))) out.push('Hours must look like "16 weeks · 208 h (96 C / 112 P): …".');
  else { const m = String(body.hours).match(/(\d+) h \((\d+) C \/ (\d+) [SP]\)/)!; if (+m[2] + +m[3] !== +m[1]) out.push('The hours do not add up: class plus practice must equal the total.'); }
  if (!/^\d+( .+)?$/.test(String(body.cap))) out.push('Cohort size must start with a number, for example "12 in teams of 3".');
  if (!Array.isArray(body.outcomes) || body.outcomes.length < 3 || body.outcomes.some((o: unknown) => !text(o, 10, 300))) out.push('List at least 3 outcomes, each 10 to 300 characters.');
  if (body.modules !== undefined && (!Array.isArray(body.modules) || body.modules.some((m: unknown) => !text(m, 2, 40)))) out.push('Modules must be short names (2 to 40 characters each).');
  if (body.graduates !== undefined && (!Array.isArray(body.graduates) || body.graduates.some((m: unknown) => !text(m, 5, 120)))) out.push('"Graduate with" items must be 5 to 120 characters each.');
  const weeks = Number(String(body.duration).match(/^\d+/)?.[0] ?? 0);
  if (!Array.isArray(body.weeks) || body.weeks.length !== weeks) out.push(`The week plan needs exactly ${weeks} weeks to match the duration.`);
  else body.weeks.forEach((w: any, i: number) => { if (!w || w.week !== i + 1 || !text(w.module, 3, 120) || !text(w.concepts, 10, 1500) || !text(w.lab, 10, 1200) || !text(w.deliverable, 10, 1200)) out.push(`Week ${i + 1} needs a number in order, a module, concepts, a lab and a deliverable.`); });
  const a = body.assessment;
  if (a) {
    if (!Array.isArray(a.rows) || !a.rows.length) out.push('Assessment needs at least one row.');
    else {
      const total = a.rows.reduce((n: number, r: unknown) => n + (parseInt(String(Array.isArray(r) ? r[1] : ''), 10) || 0), 0);
      if (total !== 100) out.push(`Assessment weights add up to ${total}%; they must add up to 100%.`);
    }
    if (!text(a.passRule, 10, 400)) out.push('State the pass rule.');
  }
  const {fee: _f, ...visible} = body;
  const hit = JSON.stringify(visible).match(BANNED);
  if (hit) out.push(`The wording "${hit[0]}" is not allowed in programme content (no fees, prices, placement or guarantee claims).`);
  return out;
}

/** Applies a published body on top of the baseline programme. Identity fields and the fee always come from the baseline. */
export function applyProgramme(base: Programme, body: any): Programme {
  if (!body || typeof body !== 'object') return base;
  const {id: _id, status: _s, version: _v, reviewed: _r, fee: _f, code: _c, slug: _sl, tier: _t, tierName: _tn, ...editable} = body;
  return {...base, ...editable} as Programme;
}
