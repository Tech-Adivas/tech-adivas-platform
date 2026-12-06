import {FEE_NOTE, FEE_PENDING, rupees} from './fee-format';
import {durationLabel} from './taxonomy';
import {modeLabel} from './batch-labels';
import {SCHOOL} from './seo';
const CONTACT_PHONE = SCHOOL.phone;

/**
 * Short question-and-answer blocks for a course page. Every answer is built only from facts already shown on that page (duration, weekly time, approved fee,
 * open batch, address, phone), so the page text and its FAQ markup always agree and nothing is promised that the page does not already say.
 */
export type CourseFaqInput = {title: string; weeks: number; hoursPerWeek: number; fee?: number; nextBatch?: {mode: string; startsOn: number} | null; instalments: boolean};
export function courseFaq(c: CourseFaqInput): [string, string][] {
  const weekly = c.weeks > 1 ? Math.max(1, Math.round(c.hoursPerWeek)) : 0;
  const qa: [string, string][] = [];
  qa.push([`How long is the ${c.title} course?`, `${c.title} runs for ${durationLabel(c.weeks)}${weekly ? `, with about ${weekly} ${weekly === 1 ? 'hour' : 'hours'} of learning each week` : ''}.`]);
  qa.push([`What is the fee for ${c.title}?`, typeof c.fee === 'number' ? `The course fee is ${rupees(c.fee)}. ${FEE_NOTE}${c.instalments ? ' Monthly instalments are available; a counsellor confirms the plan.' : ''}` : `${FEE_PENDING} The fee is confirmed with a counsellor before you enrol.`]);
  qa.push([`When does the next ${c.title} batch start?`, c.nextBatch ? `The next batch is ${modeLabel(c.nextBatch.mode).toLowerCase()}, starting ${new Date(c.nextBatch.startsOn).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long', year: 'numeric'})}. Seats are limited, so ask a counsellor to confirm availability.` : 'No batch date is open for booking yet. Send an enquiry and a counsellor will tell you the next start date.']);
  qa.push(['Where is ADIVAS and how do I reach a counsellor?', `ADIVAS School of Future Technologies is at 231, 1st Floor, Church Road, Anna Nagar, Madurai 625020. Call ${CONTACT_PHONE} or send the enquiry form on this page.`]);
  return qa;
}
