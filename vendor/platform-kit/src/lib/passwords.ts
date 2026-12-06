/** Pure crypto helpers (no framework imports) so they can be unit-tested and reused by jobs. */
const enc = new TextEncoder();
const hex = (b: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(b as ArrayBuffer), n => n.toString(16).padStart(2, '0')).join('');

export const PASSWORD_ITERATIONS = 600000;
export const randomToken = (size = 32) => hex(crypto.getRandomValues(new Uint8Array(size)));
export async function digest(value: string) { return hex(await crypto.subtle.digest('SHA-256', enc.encode(value))); }
export async function passwordHash(password: string, salt: string, iterations = PASSWORD_ITERATIONS) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations}, key, 256));
}
export function equalHash(a: string, b: string) { let d = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return d === 0; }

/**
 * Password rule, defined once. Eight characters is the minimum (long enough when combined with the sign-in rate limits and the authenticator
 * code that privileged accounts must use), up to 128. A short list of very common passwords, and the demo password used for local testing,
 * is refused so that a short minimum does not let people choose guessable ones.
 */
export const MIN_PASSWORD_LENGTH = 8, MAX_PASSWORD_LENGTH = 128;
const COMMON = new Set(['password', 'password1', 'password12', 'password123', '12345678', '123456789', '1234567890', '11111111', '00000000', 'qwertyui', 'qwerty123', 'abcd1234', 'abc12345', 'iloveyou', 'welcome1', 'welcome123', 'letmein1', 'admin123', 'admin1234', 'adivas@123', 'adivas123', 'adivas1234', 'adivas@1234', 'techadivas', 'tech@123', 'changeme', 'passw0rd', 'p@ssw0rd', 'p@ssword']);
/** Super admin and Finance accounts need at least 12 characters (and always an authenticator code; lib/mfa.ts STRONG_SIGNIN_ROLES). */
export const STRONG_PASSWORD_LENGTH = 12;
const strongRole = (role?: string) => role === 'super_admin' || role === 'finance_admin';
export function passwordProblem(pw: unknown, role?: string): string | null {
  const min = strongRole(role) ? STRONG_PASSWORD_LENGTH : MIN_PASSWORD_LENGTH;
  if (typeof pw !== 'string' || pw.length < min || pw.length > MAX_PASSWORD_LENGTH) return `Use a password between ${min} and ${MAX_PASSWORD_LENGTH} characters${strongRole(role) ? ' (Super administrator and Finance accounts need at least 12)' : ''}.`;
  if (COMMON.has(pw.toLowerCase()) || /^(.)\1+$/.test(pw)) return 'That password is too common. Choose something less guessable.';
  return null;
}
