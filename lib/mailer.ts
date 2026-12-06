/**
 * Outbound email. Provider chosen by MAIL_PROVIDER:
 *   "resend"  sends through the Resend HTTPS API (needs RESEND_API_KEY and MAIL_FROM)   [not exercised against the live service]
 *   "log"     prints to the server log (development only; never enabled implicitly in production)
 *   "smtp"    authenticated SMTP (for example the existing Zoho Mail mailbox): SMTP_HOST, SMTP_PORT (465 = TLS), SMTP_USER, SMTP_PASSWORD, MAIL_FROM
 *   "gmail"   Gmail API as a Google Workspace user, with no password: a dedicated service account (GMAIL_SIGNER_SA) with domain-wide delegation signs a short-lived
 *             token for GMAIL_SENDER through the IAM Credentials API. Needs GMAIL_SENDER, GMAIL_SIGNER_SA and MAIL_FROM.
 * With no provider configured, sending is a logged no-op and returns false; callers must not tell the user a message was sent.
 */
const gmailTokens = new Map<string, {value: string; until: number}>();
const b64url = (b: Buffer) => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** Test-only endpoint overrides; ignored in production. */
function endpoints() {
  const t = process.env.NODE_ENV !== 'production' ? process.env.GMAIL_TEST_BASE : '';
  return t ? {meta: t + '/meta', iam: t + '/iam', token: t + '/token', send: t + '/send'}
    : {meta: 'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token', iam: 'https://iamcredentials.googleapis.com', token: 'https://oauth2.googleapis.com/token', send: 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send'};
}

async function gmailAccessToken(sender: string, signer: string, now: number): Promise<string> {
  const cached = gmailTokens.get(sender); if (cached && cached.until > now + 60_000) return cached.value;
  const e = endpoints();
  const meta = await fetch(e.meta, {headers: {'Metadata-Flavor': 'Google'}});
  if (!meta.ok) throw new Error('metadata ' + meta.status);
  const runtime = (await meta.json()).access_token as string;
  const iat = Math.floor(now / 1000);
  const claims = {iss: signer, sub: sender, scope: 'https://www.googleapis.com/auth/gmail.send', aud: 'https://oauth2.googleapis.com/token', iat, exp: iat + 3600};
  const sign = await fetch(`${e.iam}/v1/projects/-/serviceAccounts/${encodeURIComponent(signer)}:signJwt`, {method: 'POST', headers: {Authorization: `Bearer ${runtime}`, 'Content-Type': 'application/json'}, body: JSON.stringify({payload: JSON.stringify(claims)})});
  if (!sign.ok) throw new Error('signJwt ' + sign.status);
  const tok = await fetch(e.token, {method: 'POST', headers: {'Content-Type': 'application/x-www-form-urlencoded'}, body: new URLSearchParams({grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: (await sign.json()).signedJwt})});
  if (!tok.ok) throw new Error('token ' + tok.status + ' ' + String((await tok.json().catch(() => ({}))).error || ''));
  const j = await tok.json();
  const fresh = {value: j.access_token as string, until: now + (Number(j.expires_in) || 3000) * 1000}; gmailTokens.set(sender, fresh);
  return fresh.value;
}

/** `sender` (Gmail provider only) sends as another mailbox of the same Google Workspace domain; `from` is the visible From header. Both default to the configured ones. */
export async function sendMail(msg: {to: string; subject: string; text: string; html?: string; sender?: string; from?: string}): Promise<boolean> {
  const provider = process.env.MAIL_PROVIDER || '';
  if (provider === 'resend') {
    const key = process.env.RESEND_API_KEY, from = process.env.MAIL_FROM;
    if (!key || !from) { console.error('Mail provider "resend" is missing RESEND_API_KEY or MAIL_FROM'); return false; }
    try {
      const r = await fetch('https://api.resend.com/emails', {method: 'POST', headers: {Authorization: `Bearer ${key}`, 'Content-Type': 'application/json'}, body: JSON.stringify({from, to: [msg.to], subject: msg.subject, text: msg.text, ...(msg.html ? {html: msg.html} : {})})});
      if (!r.ok) { console.error('Mail provider error', r.status); return false; }
      return true;
    } catch { console.error('Mail provider unreachable'); return false; }
  }
  if (provider === 'smtp') {
    const host = process.env.SMTP_HOST, user = process.env.SMTP_USER, pass = process.env.SMTP_PASSWORD, port = Number(process.env.SMTP_PORT || 465), from = process.env.MAIL_FROM || user;
    if (!host || !user || !pass || !from) { console.error('Mail provider "smtp" is missing SMTP_HOST, SMTP_USER, SMTP_PASSWORD or MAIL_FROM'); return false; }
    const local = ['localhost', '127.0.0.1'].includes(host) && process.env.NODE_ENV !== 'production' && process.env.SMTP_INSECURE_LOCAL === '1';   // tests only: a local server without TLS
    try {
      const nm: any = await import('nodemailer').catch(async () => (await import('node:module')).createRequire(process.cwd() + '/')('nodemailer'));
      const transport = (nm.default ?? nm).createTransport({host, port, secure: !local && port === 465, ignoreTLS: local, requireTLS: !local && port !== 465, auth: {user, pass}, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000});
      const info = await transport.sendMail({from, to: msg.to, subject: msg.subject, text: msg.text, ...(msg.html ? {html: msg.html} : {})});
      return Array.isArray(info.accepted) && info.accepted.length > 0;
    } catch (e: any) { console.error('SMTP error', e?.code || e?.responseCode || 'unknown'); return false; }
  }
  if (provider === 'gmail') {
    const sender = msg.sender || process.env.GMAIL_SENDER, signer = process.env.GMAIL_SIGNER_SA, from = msg.from || (msg.sender ? msg.sender : process.env.MAIL_FROM || sender);
    if (!sender || !signer || !from) { console.error('Mail provider "gmail" is missing GMAIL_SENDER, GMAIL_SIGNER_SA or MAIL_FROM'); return false; }
    try {
      const nm: any = await import('nodemailer').catch(async () => (await import('node:module')).createRequire(process.cwd() + '/')('nodemailer'));
      const built = await (nm.default ?? nm).createTransport({streamTransport: true, buffer: true, newline: 'unix'}).sendMail({from, to: msg.to, subject: msg.subject, text: msg.text, ...(msg.html ? {html: msg.html} : {})});
      const send = async (token: string) => fetch(endpoints().send, {method: 'POST', headers: {Authorization: `Bearer ${token}`, 'Content-Type': 'application/json'}, body: JSON.stringify({raw: b64url(built.message as Buffer)})});
      let r = await send(await gmailAccessToken(sender, signer, Date.now()));
      if (r.status === 401) { gmailTokens.delete(sender); r = await send(await gmailAccessToken(sender, signer, Date.now())); }
      if (!r.ok) { console.error('Gmail API error', r.status); return false; }
      return true;
    } catch (e: any) { console.error('Gmail send failed:', String(e?.message || 'unknown').slice(0, 120)); return false; }
  }
  if (provider === 'log' && process.env.NODE_ENV !== 'production') { console.log(`[mail] to=${msg.to} subject=${msg.subject}\n${msg.text}`); return true; }
  console.error('No mail provider configured; email not sent');
  return false;
}
