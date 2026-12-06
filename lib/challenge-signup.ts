import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import * as V from '@tech-adivas-tass/platform-kit/lib/validate';
import {assertValid} from '@tech-adivas-tass/platform-kit/lib/invalid';
import {createLead} from './leads';
import {readPayload, signPayload} from './challenge';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {limited} from '@tech-adivas-tass/platform-kit/lib/security';

/** Who is taking the challenge. "working" is the sign-up wording for the professional level. */
export const AUDIENCES = [
  {id: 'school', tier: 'school', label: 'School student', org: 'School name', orgRequired: true},
  {id: 'college', tier: 'college', label: 'College student or graduate', org: 'College name', orgRequired: true},
  {id: 'working', tier: 'professional', label: 'Working professional', org: 'Company or organisation', orgRequired: false},
] as const;
export type Registrant = {first: string; last: string; email: string; phone: string; audience: string; tier: 'school' | 'college' | 'professional'; organisation: string; place: string; subject: string; exp: number};
const TTL = 3 * 3600_000;

/**
 * The sign-up that comes before the Skill Challenge: name, phone, email, who they are (with their school, college or, optionally, company), place and an optional comment.
 * It saves a lead for the counsellors (consent is required and recorded) and returns a signed token that lets the result be emailed to the address given.
 * The address is not verified here, so sending is limited per address and per network, and the email says why it was sent.
 */
export async function registerChallenger(db: Db, input: Record<string, unknown>, ip: string, now = Date.now()) {
  const aud = AUDIENCES.find(a => a.id === input.audience);
  const optional = <T,>(v: unknown, rule: (x: unknown) => V.Result<T>, empty: T): V.Result<T> => (v === undefined || v === null || (typeof v === 'string' && !v.trim()) ? {ok: true, value: empty} : rule(v));
  const v = assertValid(V.check({
    first: V.name(input.first, 'First name'), last: V.name(input.last, 'Last name'), phone: V.mobile(input.phone), email: V.email(input.email, {required: true}),
    audience: aud ? {ok: true as const, value: aud.id} : {ok: false as const, error: 'Choose whether you are a school student, a college student or a working professional.'},
    organisation: aud?.orgRequired ? V.placeName(input.organisation, aud.org, 150) : optional(input.organisation, x => V.placeName(x, 'Company or organisation', 150), ''),
    place: V.placeName(input.place, 'Place'), comments: optional(input.comments, x => V.paragraph(x, 1, 800, 'Comments'), ''),
    ...(input.consent === true ? {} : {consent: {ok: false as const, error: 'Please agree so we can contact you and email your result.'}}),
  }));
  if (await limited('challenge-signup:' + v.values.email.toLowerCase(), 5, 24 * 3600_000)) throw new Denied(429, 'This email address has been used several times today. Please try again tomorrow.');
  const subject = String(input.subject ?? ''), a = aud!;
  const message = [`Skill Challenge sign-up. Level: ${a.label}. Subject: ${subject}.`, v.values.comments && `Comments: ${v.values.comments}`].filter(Boolean).join('\n');
  await createLead(db, {name: `${v.values.first} ${v.values.last}`, phone: v.values.phone, email: v.values.email, place: v.values.place, organisation: v.values.organisation, message, consent: true, contactPref: 'email', requestType: 'enquiry', source: `skill-challenge | ${a.id}`});
  const reg: Registrant = {first: v.values.first, last: v.values.last, email: v.values.email, phone: v.values.phone, audience: a.id, tier: a.tier, organisation: v.values.organisation, place: v.values.place, subject, exp: now + TTL};
  return {token: signPayload(reg), tier: a.tier};
}
export const readRegistrant = (token: unknown, now = Date.now()) => readPayload<Registrant>(token, now);
