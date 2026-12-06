import {randomUUID} from 'node:crypto';
import {database, limited} from '@tech-adivas-tass/platform-kit/lib/security';
import {registerChallenger, readRegistrant} from '@/lib/challenge-signup';
import {challengeEmail} from '@/lib/challenge-email';
import {sendMail} from '@tech-adivas-tass/platform-kit/lib/mailer';
import {readTicket} from '@/lib/challenge';
import {subjectLabel} from '@/lib/taxonomy';
import {SCHOOL_SITE} from '@/lib/site';
import {networkKey} from '@tech-adivas-tass/platform-kit/lib/platform';
import {startChallenge, gradeChallenge} from '@/lib/challenge';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {contentProvider} from '@/lib/content-store';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

// Public. The challenge itself is stateless (no stored answers); the sign-up before it saves a lead for the counsellors and lets the result be emailed. Rate-limited to stop scraping the question bank.
async function throttle(request: Request, kind: string) {
  try { const ip = networkKey(request); if (await limited(`challenge-${kind}:${ip}`, ip === 'gateway' ? 600 : 60, 3600000)) throw new Denied(429, 'Too many requests. Please try again later.'); }
  catch (e) { if (e instanceof Denied) throw e; /* if the limiter store is unavailable, the challenge still works */ }
}

export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    await throttle(request, 'start');
    const p = new URL(request.url).searchParams;
    const c = startChallenge(String(p.get('subject')) as any, String(p.get('tier')) as any, randomUUID(), Date.now(), await contentProvider());
    return c ? json(c) : json({error: 'Choose a level and a subject.'}, 400);
  } catch (e) { return fail(e); }
}

export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const b = await readJson(request, 16384);
    if (b.action === 'register') {
      await throttle(request, 'register');
      if (typeof b.website === 'string' && b.website.trim()) return json({token: '', tier: 'school'});          // the hidden field a person never fills
      return json(await registerChallenger(database(), b, networkKey(request)));
    }
    await throttle(request, 'grade');
    const r: any = typeof b.ticket === 'string' && b.answers && typeof b.answers === 'object' && !Array.isArray(b.answers) ? gradeChallenge(b.ticket, b.answers as Record<string, unknown>, Date.now(), await contentProvider()) : null;
    if (!r) return json({error: 'This challenge has expired. Please start a new one.'}, 400);
    return json({...r, emailed: await emailResult(b, r)});
  } catch (e) { return fail(e); }
}

/** Emails the result to the address given at sign-up. Never blocks or fails the result: the person always sees their result on the page. */
async function emailResult(b: Record<string, unknown>, result: any): Promise<boolean> {
  try {
    const reg = readRegistrant(b.reg), ticket = readTicket(String(b.ticket));
    if (!reg || !ticket) return false;
    if (await limited('challenge-mail:' + reg.email.toLowerCase(), 3, 3600000)) return false;
    const base = SCHOOL_SITE;
    const m = challengeEmail({first: reg.first, subjectLabel: subjectLabel(ticket.s), levelLabel: ({school: 'School student', college: 'College student or graduate', professional: 'Working professional'} as Record<string, string>)[ticket.t] ?? '', baseUrl: base, result});
    const who = process.env.RESULT_MAIL_SENDER || 'admin@techadivas.com', fromName = 'ADIVAS School of Future Technologies';
    const deliver = async () => (await sendMail({to: reg.email, ...m, sender: who, from: `${fromName} <${who}>`})) || sendMail({to: reg.email, ...m});   // from admin@techadivas.com; the normal sender is the fallback
    const sent = await Promise.race([deliver(), new Promise<boolean>(r => setTimeout(() => r(false), 12000))]);
    const right = result.review.filter((x: any) => x.correct).length;
    await database().prepare("UPDATE leads SET message=substr(message || ?,1,2000),updated=? WHERE phone_norm=? AND status NOT IN ('enrolled','lost')").bind(`\n---\nSkill Challenge result: ${right} of ${result.review.length} (${result.percent}%). Suggested start: ${result.roadmap?.startAt?.title ?? 'n/a'}. Result email ${sent ? 'sent' : 'not sent'}.`, Date.now(), reg.phone).run().catch(() => {});
    return !!sent;
  } catch { return false; }
}
