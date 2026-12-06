import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {queueEmail, flushOutbox} from '@tech-adivas-tass/platform-kit/lib/outbox';
import {CONTACT_EMAIL, contactInbox} from './site';
import {check, email as emailRule, line, name as nameRule, paragraph, phone as phoneRule} from '@tech-adivas-tass/platform-kit/lib/validate';
import {assertValid} from '@tech-adivas-tass/platform-kit/lib/invalid';
import {TCPS_SITE} from './sites';

/**
 * Public enquiries (corporate and school contact forms). The row is stored first; e-mails go through the outbox, so a mail
 * problem can never lose an enquiry. The same person sending the same message twice within 10 minutes is treated as one request.
 */
export const DEDUPE_WINDOW_MS = 10 * 60_000;
const t = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

export type EnquiryInput = {name?: unknown; email?: unknown; phone?: unknown; interest?: unknown; message?: unknown; signal?: unknown};
export async function saveEnquiry(db: Db, input: EnquiryInput, education: boolean, now = Date.now()) {
  const signal = t(input.signal, 80).replace(/[^\w .,;:/&()+-]/g, '');
  const {values: {name, email, phone, interest, message}} = assertValid(check({
    name: nameRule(input.name, 'Your name'), email: emailRule(input.email), phone: phoneRule(input.phone),
    interest: line(input.interest, 2, 100, 'Subject'), message: paragraph(input.message, 5, 2000, 'Message'),
  }));
  const label = (education ? 'ADIVAS: ' : 'Engineering: ') + interest;
  const dup = await db.prepare('SELECT id FROM enquiries WHERE email=? AND message=? AND interest=? AND created>?').bind(email, message, label, now - DEDUPE_WINDOW_MS).first();
  if (dup) return {ok: true as const, duplicate: true};                                      // double click, retry or flaky network: one request
  const id = crypto.randomUUID();
  await db.prepare('INSERT INTO enquiries(id,name,email,phone,interest,message,created) VALUES(?,?,?,?,?,?,?)').bind(id, name, email, phone, label, message, now).run();
  const site = education ? 'ADIVAS School' : 'Tech Adivas';
  await queueEmail(db, {kind: 'enquiry-staff', to: contactInbox(), subject: `New ${site} enquiry from ${name}${signal ? ' [' + signal + ']' : ''}`, dedupeKey: `enquiry:${id}`,
    body: `A new enquiry arrived on the ${site} website.\n\nName: ${name}\nEmail: ${email}\nPhone: ${phone}\nInterested in: ${interest}${signal ? '\nSignal: ' + signal : ''}\n\nMessage:\n${message}\n\nReference: ${id}`}, now);
  await queueEmail(db, {kind: 'enquiry-confirm', to: email, subject: `We received your message | ${site}`, dedupeKey: `enquiry-confirm:${id}`,
    body: `Hello ${name},\n\nThank you for contacting ${site}. We have received your message and a member of our team will reply to you soon.\n\n${/^readiness/i.test(interest) ? `Here is the summary you submitted, for your records:\n\n${message}\n\n` : ''}If your question is urgent you can write to ${CONTACT_EMAIL}.\n\n${site}`}, now);
  await flushOutbox(db, 5, now).catch(() => {});
  return {ok: true as const, duplicate: false, id};
}

/** Staff notification and applicant confirmation for a NEW admissions lead (not for a repeat of an open one). */
export async function queueLeadEmails(db: Db, lead: {id: string; name: string; email: string; phone: string; requestType: string; courseTitle: string; message: string; contactPref: string; site?: string}, now = Date.now()) {
  const tcps = lead.site === 'tcps';   // a TCPS enquiry never carries ADIVAS wording
  const kind = ({fee_request: 'fee request', demo: 'demo class request', callback: 'callback request', counselling: 'counselling request', visit: tcps ? 'centre visit request' : 'visit request'} as Record<string, string>)[lead.requestType] || 'enquiry';
  await queueEmail(db, {kind: 'lead-staff', to: contactInbox(), subject: `New ${tcps ? TCPS_SITE.short : 'ADIVAS'} ${kind}${lead.courseTitle ? ': ' + lead.courseTitle : ''}`, dedupeKey: `lead:${lead.id}`,
    body: `A new ${kind} was submitted on the ${tcps ? TCPS_SITE.short : 'ADIVAS'} website.\n\nName: ${lead.name}\nPhone: ${lead.phone}\nEmail: ${lead.email || 'not given'}\nPrefers: ${lead.contactPref}\nProgramme: ${lead.courseTitle || 'not specified'}\n\nMessage:\n${lead.message || '(none)'}\n\nOpen the admissions workspace to assign and follow up. Reference: ${lead.id}`}, now);
  if (lead.email) await queueEmail(db, {kind: 'lead-confirm', to: lead.email, subject: tcps ? `We received your request | ${TCPS_SITE.name}` : 'We received your request | ADIVAS School', dedupeKey: `lead-confirm:${lead.id}`,
    body: tcps ? `Hello ${lead.name},\n\nThank you for contacting ${TCPS_SITE.name}. We have received your ${kind} and a counsellor will contact you by ${lead.contactPref === 'email' ? 'email' : lead.contactPref}. No payment is needed to ask.\n\nQuestions in the meantime: call ${TCPS_SITE.phone}\n\n${TCPS_SITE.name}`
      : `Hello ${lead.name},\n\nThank you for contacting ADIVAS School of Future Technologies. We have received your ${kind} and a counsellor will contact you by ${lead.contactPref === 'email' ? 'email' : lead.contactPref}. No payment is needed to ask.\n\nQuestions in the meantime: ${CONTACT_EMAIL}\n\nADIVAS`}, now);
  await flushOutbox(db, 5, now).catch(() => {});
}
