// The standalone Next.js server builds request.url from its own HOSTNAME/PORT (0.0.0.0:8080 in
// the container), so it never equals the browser's Origin behind Cloud Run or a load balancer.
// Compare the Origin header with the host the client actually requested instead.
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  const host = (request.headers.get('x-forwarded-host') || request.headers.get('host') || '').split(',')[0].trim().toLowerCase();
  if (!origin || !host) return false;
  let parsed: URL;
  try { parsed = new URL(origin); } catch { return false; }
  if (parsed.host.toLowerCase() !== host) return false;
  return parsed.protocol === 'https:' || (parsed.protocol === 'http:' && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host));
}
