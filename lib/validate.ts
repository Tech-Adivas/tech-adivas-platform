/**
 * One set of field rules for the whole product, used by the server (which is the authority) and by the forms (for instant, specific
 * messages). Each rule takes whatever arrived, and either returns the cleaned value or a plain-language error for that field. Rules reject
 * bad input; they never silently cut it short. Pure functions: no imports, safe in the browser.
 */
export type Result<T> = {ok: true; value: T} | {ok: false; error: string};
const good = <T,>(value: T): Result<T> => ({ok: true, value});
const bad = (error: string): Result<never> => ({ok: false, error});

// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B\u200E\u200F\u202A-\u202E\u2060\uFEFF]/;
const single = (v: unknown) => (typeof v === 'string' ? v.normalize('NFC').replace(/\s+/g, ' ').trim() : null);

export const name = (v: unknown, label = 'Name'): Result<string> => {
  const s = single(v); if (s === null || s === '') return bad(`Enter ${label.toLowerCase()}.`);
  if (CONTROL.test(s)) return bad(`${label} has characters that are not allowed.`);
  if (s.length < 2) return bad(`${label} must be at least 2 characters.`);
  if (s.length > 100) return bad(`${label} must be 100 characters or fewer.`);
  if (!/^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u.test(s)) return bad(`${label} can have letters, spaces, full stops, apostrophes and hyphens only.`);
  return good(s);
};

export const email = (v: unknown, o: {required?: boolean} = {required: true}): Result<string> => {
  const s = typeof v === 'string' ? v.trim().toLowerCase() : null;
  if (s === null || s === '') return o.required === false ? good('') : bad('Enter your email address.');
  if (s.length > 254) return bad('Email must be 254 characters or fewer.');
  const m = /^([A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64})@((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24})$/.exec(s);
  if (!m || m[1].startsWith('.') || m[1].endsWith('.') || m[1].includes('..')) return bad('Enter a valid email address, like name@example.com.');
  return good(s);
};

/** An Indian mobile number: 10 digits starting 6 to 9, with an optional +91, 91 or 0 in front. Returns the 10 digits. */
export const mobile = (v: unknown): Result<string> => {
  if (typeof v !== 'string' || !v.trim()) return bad('Enter your mobile number.');
  if (!/^\(?\+?\d[\d\s()-]*$/.test(v.trim())) return bad('The mobile number can have digits, spaces and hyphens only.');
  const d = v.replace(/\D/g, ''), n = d.length > 10 ? d.slice(-10) : d;
  if (!(d.length === 10 || (d.length === 11 && d[0] === '0') || (d.length === 12 && d.startsWith('91'))) || !/^[6-9]\d{9}$/.test(n)) return bad('Enter a valid 10-digit mobile number that starts with 6, 7, 8 or 9.');
  return good(n);
};

/** An Indian mobile, or an international number written with a country code (+, then 8 to 15 digits). Returns 10 digits or +digits. */
export const phone = (v: unknown): Result<string> => {
  if (typeof v !== 'string' || !v.trim()) return bad('Enter your phone number.');
  const s = v.trim();
  if (s.startsWith('+') && !s.startsWith('+91')) {
    const d = s.slice(1).replace(/[\s()-]/g, '');
    if (!/^[1-9]\d{7,14}$/.test(d)) return bad('Enter the number with its country code, for example +44 20 7946 0958.');
    return good('+' + d);
  }
  return mobile(v);
};

const sized = (min: number, max: number, label: string, s: string | null, allowNewlines: boolean): Result<string> => {
  if (s === null) return bad(`Enter ${label.toLowerCase()}.`);
  if (CONTROL.test(s)) return bad(`${label} has characters that are not allowed.`);
  if (s.length < min) return bad(min <= 1 || s === '' ? `Enter ${label.toLowerCase()}.` : `${label} must be at least ${min} characters.`);
  if (s.length > max) return bad(`${label} must be ${max} characters or fewer.`);
  return good(s);
};
/** A single line of text. */
export const line = (v: unknown, min: number, max: number, label: string): Result<string> => sized(min, max, label, single(v), false);
/** Several lines of text (messages, briefs). Line breaks are kept; runs of blank lines are squeezed. */
export const paragraph = (v: unknown, min: number, max: number, label: string): Result<string> =>
  sized(min, max, label, typeof v === 'string' ? v.normalize('NFC').replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim() : null, true);
/** A town, city, school, college or organisation: needs a letter, and no markup characters. */
export const placeName = (v: unknown, label: string, max = 100): Result<string> => {
  const r = line(v, 2, max, label); if (!r.ok) return r;
  if (!/\p{L}/u.test(r.value)) return bad(`${label} must contain letters.`);
  if (!/^[\p{L}\p{M}\p{N} .,'’&()/:-]+$/u.test(r.value)) return bad(`${label} has characters that are not allowed.`);
  return good(r.value);
};
/** A time or other count stored as a database BIGINT: a whole number in a range the database can always read back. */
export const BIGINT_SAFE_MAX = 8_000_000_000_000;
export const integer = (v: unknown, min: number, max: number, label: string): Result<number> => {
  const n = typeof v === 'string' && /^-?\d+$/.test(v.trim()) ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isInteger(n)) return bad(`${label} must be a whole number.`);
  if (n < min || n > max) return bad(`${label} must be between ${min} and ${max}.`);
  return good(n);
};
export const oneOf = <T extends string>(v: unknown, list: readonly T[], label: string): Result<T> =>
  typeof v === 'string' && (list as readonly string[]).includes(v) ? good(v as T) : bad(`Choose a valid ${label.toLowerCase()}.`);
/** An identifier such as a course id or batch code: letters, digits, hyphen, underscore, full stop. */
export const code = (v: unknown, min: number, max: number, label: string): Result<string> => {
  const s = typeof v === 'string' ? v.trim() : '';
  if (s.length < min || s.length > max || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(s)) return bad(`${label} must be ${min} to ${max} characters: letters, digits, hyphen, underscore or full stop.`);
  return good(s);
};
/** An https link. */
export const httpsUrl = (v: unknown, label = 'Link'): Result<string> => {
  const s = typeof v === 'string' ? v.trim() : '';
  try { const u = new URL(s); if (u.protocol !== 'https:' || !u.hostname.includes('.') || s.length > 500) throw 0; return good(u.toString()); } catch { return bad(`${label} must be a full https:// address.`); }
};
/** A time as milliseconds, or a date-time string; empty means "none" (0) unless required. Rejects the past when `future` is set. */
export const moment = (v: unknown, label: string, o: {required?: boolean; future?: boolean; now?: number} = {}): Result<number> => {
  if (v === undefined || v === null || v === '' || v === 0) return o.required ? bad(`Choose ${label.toLowerCase()}.`) : good(0);
  const t = typeof v === 'number' ? v : typeof v === 'string' ? new Date(v).getTime() : NaN;
  if (!Number.isFinite(t) || t < 0 || t > 8_000_000_000_000) return bad(`${label} is not a valid date and time.`);
  if (o.future && t <= (o.now ?? Date.now())) return bad(`${label} must be in the future.`);
  return good(Math.floor(t));
};

/** Runs named rules and gathers every message, so a form can show all of them at once. */
export function check<R extends Record<string, Result<any>>>(rules: R): {ok: true; values: {[K in keyof R]: Extract<R[K], {ok: true}>['value']}} | {ok: false; errors: Record<string, string>} {
  const errors: Record<string, string> = {}, values: Record<string, unknown> = {};
  for (const [k, r] of Object.entries(rules)) if (r.ok) values[k] = r.value; else errors[k] = r.error;
  return Object.keys(errors).length ? {ok: false, errors} : {ok: true, values: values as any};
}

/** Accounts for the institute's own people (everything except learners and parents) must use a company email address; learners and parents may use any. */
/** Roles that are not institute staff, so any email address is accepted for them. */
export const PUBLIC_ROLES = ['learner', 'parent', 'recruiter'] as const;
export const staffDomains = (raw?: string): string[] => (raw || 'techadivas.com').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
export const workEmail = (value: string, role: string, domains: string[]): Result<string> => {
  if ((PUBLIC_ROLES as readonly string[]).includes(role)) return good(value);
  const d = value.split('@')[1]?.toLowerCase() ?? '';
  return domains.includes(d) ? good(value) : bad(`Staff accounts need a company email address (${domains.map(x => '@' + x).join(' or ')}). Personal addresses are not accepted for staff.`);
};
