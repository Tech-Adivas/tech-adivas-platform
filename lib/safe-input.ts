/** Safeguards shared by every API route: what a request body may contain, and what a database error caused by the person's input means. */

/** NUL and other control characters (not tab, line feed or carriage return) have no place in text, and a NUL makes the database refuse the row. */
const BAD_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
export function cleanStrings(v: unknown, depth = 0, budget = {n: 0}): boolean {
  if (++budget.n > 200_000 || depth > 24) return false;
  if (typeof v === 'string') return !BAD_CHARS.test(v);
  if (Array.isArray(v)) return v.every(x => cleanStrings(x, depth + 1, budget));
  if (v && typeof v === 'object') return Object.entries(v).every(([k, x]) => !BAD_CHARS.test(k) && cleanStrings(x, depth + 1, budget));
  return true;
}

/** Database errors that come from what the person typed (not from a fault) become a clear 400, 404 or 409, never a 503. */
export function dbProblem(e: unknown): {status: 400 | 404 | 409; message: string} | null {
  const code = typeof e === 'object' && e && 'code' in e ? String((e as {code: unknown}).code) : '';
  if (code) { const x = e as {message?: unknown; constraint?: unknown; column?: unknown; table?: unknown}; console.warn(JSON.stringify({severity: 'WARNING', message: 'db-refused', code, detail: String(x.message ?? ''), table: x.table, column: x.column, constraint: x.constraint})); }   // exact reason in the logs; people see a generic message
  if (code === '23505') return {status: 409, message: 'That already exists.'};
  if (code === '23503') return {status: 404, message: 'A record this refers to was not found.'};
  if (['22P02', '22003', '22021', '22007', '22008', '22001', '23502', '23514'].includes(code)) return {status: 400, message: 'Some of the details are not valid. Please check them and try again.'};
  return null;
}
