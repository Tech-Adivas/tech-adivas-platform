import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {Invalid} from '@tech-adivas-tass/platform-kit/lib/invalid';
import {cleanStrings, dbProblem} from '@/lib/safe-input';
export {dbProblem};
import {sameOrigin} from '@tech-adivas-tass/platform-kit/lib/origin';
import {log, newRef, trimStack} from '@/lib/log';

/** Failed responses are logged with their exact reason (Cloud Run logs); people only ever see a generic message (app/error-shield.tsx). */
export const logFailure = (status: number, data: unknown) => { if (status >= 400 && data && typeof data === 'object' && 'error' in (data as any)) console.warn(JSON.stringify({severity: status >= 500 ? 'ERROR' : 'WARNING', message: 'api-failure', status, error: (data as any).error, fields: (data as any).fields})); };
export const json = (data: unknown, status = 200) => (logFailure(status, data), Response.json(data, {status, headers: {'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff'}}));

/** Maps service errors to HTTP. Unknown errors return a generic 503 and are never echoed to the client. */
export function fail(e: unknown) {
  if (e instanceof Invalid) return json({error: e.message, fields: e.fields}, 400);
  if (e instanceof Denied) return json({error: e.message, ...((e as any).conflicts ? {conflicts: (e as any).conflicts} : {})}, e.status);
  const db = dbProblem(e);
  if (db) return json({error: db.message}, db.status);
  const ref = newRef();   // unexpected failure: the full reason and stack go to the log under this reference; the person sees a generic message and the reference
  log('ERROR', 'api-error', {ref, error: e instanceof Error ? e.message : 'unknown', name: e instanceof Error ? e.name : undefined, stack: trimStack(e)});
  return json({error: 'The request could not be completed. Please try again.', ref}, 503);
}

/** Same-origin JSON body with a size limit. Throws Denied(400) when malformed. */
export async function readJson(request: Request, max = 8192): Promise<Record<string, unknown>> {
  if (!sameOrigin(request)) throw new Denied(403, 'Request origin is not allowed.');
  if (!request.headers.get('content-type')?.includes('application/json')) throw new Denied(400, 'Use a JSON request.');
  const raw = await request.text();
  if (raw.length > max) throw new Denied(400, 'The request is too large.');
  let b: unknown; try { b = JSON.parse(raw); } catch { throw new Denied(400, 'Invalid request.'); }
  if (!b || typeof b !== 'object' || Array.isArray(b)) throw new Denied(400, 'Invalid request.');
  if (!cleanStrings(b)) throw new Denied(400, 'The request contains characters that are not allowed.');
  return b as Record<string, unknown>;
}
