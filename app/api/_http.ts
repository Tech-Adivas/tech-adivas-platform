import {Denied} from '@/lib/rbac';

export const json = (data: unknown, status = 200) => Response.json(data, {status, headers: {'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff'}});

/** Maps service errors to HTTP. Unknown errors return a generic 503 and are never echoed to the client. */
export function fail(e: unknown) {
  if (e instanceof Denied) return json({error: e.message}, e.status);
  console.error('API error', e instanceof Error ? e.message : 'unknown');
  return json({error: 'The request could not be completed. Please try again.'}, 503);
}

/** Same-origin JSON body with a size limit. Throws Denied(400) when malformed. */
export async function readJson(request: Request, max = 8192): Promise<Record<string, unknown>> {
  if (request.headers.get('origin') !== new URL(request.url).origin) throw new Denied(403, 'Request origin is not allowed.');
  if (!request.headers.get('content-type')?.includes('application/json')) throw new Denied(400, 'Use a JSON request.');
  const raw = await request.text();
  if (raw.length > max) throw new Denied(400, 'The request is too large.');
  let b: unknown; try { b = JSON.parse(raw); } catch { throw new Denied(400, 'Invalid request.'); }
  if (!b || typeof b !== 'object' || Array.isArray(b)) throw new Denied(400, 'Invalid request.');
  return b as Record<string, unknown>;
}
