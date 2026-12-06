import {hasCompanyFinance} from '@/lib/finance-auth-policy';
import {database, switchActiveRole, sessionRecord, limited, sessionActor, digest, sessionTtlMs} from '@tech-adivas-tass/platform-kit/lib/security';
import {networkKey} from '@tech-adivas-tass/platform-kit/lib/platform';
import {mfaEnabled, mfaApplies, startSetup, confirmSetup, verifyLogin, resetMfa, wrongCodeMessage} from '@/lib/mfa';
import {sendQueued} from '@tech-adivas-tass/platform-kit/lib/outbox';
import {createResetToken, completeReset, RESET_TTL_MS} from '@/lib/reset';
import {sendMail} from '@tech-adivas-tass/platform-kit/lib/mailer';
import {publicBaseUrl} from '@tech-adivas-tass/platform-kit/lib/origin';
import {Denied, requirePermission} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {mayCreateRole} from '@tech-adivas-tass/platform-kit/lib/invite';
import {fail, json, readJson} from '../_http';
import {cookies} from 'next/headers';
export const dynamic = 'force-dynamic';

const s = (v: unknown, n = 200) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const sessionCookie = (token: string, age: number) => `adivas_session=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;

function baseUrl(request: Request) {
  try { return publicBaseUrl(request); } catch { throw new Denied(503, 'Password reset is not configured on this server.'); }
}

export async function GET() {
  try {
    const rec = await sessionRecord();
    if (!rec) return json({signedIn: false});
    return json({signedIn: true, mfa: {enabled: await mfaEnabled(database(), rec.id), verified: rec.mfa_ok === 1}});
  } catch (e) { return fail(e); }
}

export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const b = await readJson(request), db = database(), ip = networkKey(request), action = s(b.action, 40);
    if (action === 'switch-role') {
      try { return json({ok: true, role: await switchActiveRole(s(b.role, 30))}); }
      catch (e) { if (e instanceof Error && e.message === 'ROLE_NOT_HELD') return json({error: 'You do not hold that role.'}, 403); throw e; }
    }

    if (action === 'password-reset-request') {
      const email = s(b.email).toLowerCase();
      if (await limited('reset-ip:' + ip, ip === 'gateway' ? 200 : 10, 3600000) || (email && await limited('reset:' + email, 3, 3600000))) throw new Denied(429, 'Too many requests. Please try again later.');
      const generic = {ok: true, message: 'If that email belongs to an ADIVAS account, we have sent a link to reset the password. The link works for 30 minutes.'};
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(generic);
      const base = baseUrl(request);
      const t = await createResetToken(db, email);
      if (t) await sendQueued(db, {kind: 'password-reset', to: t.email, subject: 'Reset your ADIVAS password', dedupeKey: `reset:${t.token.slice(0, 16)}`, body: `Hello ${t.name},\n\nUse this link to choose a new password (valid for ${RESET_TTL_MS / 60000} minutes, one use):\n${base}/learn/reset?token=${t.token}\n\nIf you did not ask for this, ignore this email; your password has not changed.\n\nADIVAS`});
      return json(generic);   // identical whether or not the account exists, or the mail could be sent
    }
    if (action === 'password-reset-complete') {
      if (await limited('reset-complete:' + ip, ip === 'gateway' ? 200 : 15, 3600000)) throw new Denied(429, 'Too many attempts. Please try again later.');
      return json(await completeReset(db, s(b.token, 100), typeof b.password === 'string' ? b.password : ''));
    }

    const rec = await sessionRecord();
    if (!rec) throw new Denied(403, 'Sign in to continue.');
    const companyFinance=await hasCompanyFinance(db,rec.id);
    // MFA_REQUIRED=1 turns two-step sign-in on for everyone it covers; Super admin and Finance always use it.
    if (action.startsWith('mfa') && action !== 'admin-reset-mfa' && !mfaApplies(rec.role)&&!companyFinance) return json({error: 'Two-step sign-in is not switched on.'}, 404);

    if (action === 'mfa-setup-start') return json(await startSetup(db, rec.id, rec.email));
    if (action === 'mfa-setup-confirm' || action === 'mfa-verify') {
      if (await limited('mfa:' + rec.id, 8, 900000)) throw new Denied(429, 'Too many attempts. Wait 15 minutes and try again.');
      let recoveryCodes: string[] | undefined, recoveryUsed = false;
      if (action === 'mfa-setup-confirm') recoveryCodes = (await confirmSetup(db, rec.id, s(b.code, 20))).recoveryCodes;
      else {
        if (rec.mfa_ok === 1) throw new Denied(409, 'Already verified.');
        const r = await verifyLogin(db, rec.id, s(b.code, 20));
        if (!r.ok) throw new Denied(400, wrongCodeMessage(r.reason));
        recoveryUsed = r.recovery;
      }
      if (rec.mfa_ok === 0) {   // second factor satisfied: promote this session to a full one with the normal lifetime
        const token = (await cookies()).get('adivas_session')!.value, ttl = companyFinance?8*3600000:sessionTtlMs(rec.role);
        await db.prepare('UPDATE sessions SET mfa_ok=1,mfa_verified_at=?,expires=?,last_seen=? WHERE hash=?').bind(Date.now(),Date.now() + ttl, Date.now(), await digest(token)).run();
        return Response.json({ok: true, recoveryCodes, recoveryUsed}, {headers: {'Cache-Control': 'private, no-store', 'Set-Cookie': sessionCookie(token, ttl / 1000)}});
      }
      return json({ok: true, recoveryCodes});
    }
    if (action === 'admin-reset-mfa') {
      const actor = await sessionActor();
      await requirePermission(db, actor, 'permissions.grant');
      const target = s(b.userId, 100);
      const t = await db.prepare('SELECT role FROM students WHERE id=?').bind(target).first<{role: string}>();
      if (!t) throw new Denied(404, 'Account not found.');
      if (target === actor!.id) throw new Denied(403, 'Another administrator must reset your authenticator.');
      if (!mayCreateRole(actor!.role, t.role)) throw new Denied(403, 'Only a super administrator can reset the authenticator of an administrator or Finance account.');
      await resetMfa(db, actor!.id, actor!.role, target);
      return json({ok: true});
    }
    return json({error: 'Unknown operation.'}, 400);
  } catch (e) { return fail(e); }
}
