/**
 * Same-origin check for state-changing requests (CSRF defence, together with SameSite=Strict cookies).
 *
 * `new URL(request.url).origin` cannot be used behind Cloud Run: the standalone Next.js server builds request.url from its
 * bind address (http://0.0.0.0:8080), not from the public hostname. The public host arrives in the Host header and the
 * scheme in X-Forwarded-Proto. A browser always sets Origin on cross-site POSTs, so a foreign site can never match the Host.
 * ALLOWED_ORIGINS (comma separated, optional) permits extra exact origins, for example a staging hostname.
 */
export function expectedOrigin(request: Request): string {
  const host = request.headers.get('x-forwarded-host')?.split(',')[0].trim() || request.headers.get('host') || new URL(request.url).host;
  const proto = request.headers.get('x-forwarded-proto')?.split(',')[0].trim() || (host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : new URL(request.url).protocol.replace(':', ''));
  return `${proto}://${host}`;
}

export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  if (origin === expectedOrigin(request)) return true;
  return (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean).includes(origin);
}

/** Where emailed links point. In production this MUST come from configuration so a forged Host header cannot poison reset or invitation emails. */
export function publicBaseUrl(request: Request): string {
  const configured = process.env.PUBLIC_BASE_URL;
  if (configured) return configured.replace(/\/$/, '');
  if (process.env.NODE_ENV === 'production') throw new Error('PUBLIC_BASE_URL is not configured');
  return expectedOrigin(request);
}
