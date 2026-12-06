/**
 * The Follow-up centre now lives in the independent CRM (crm.techadivas.com). When FOLLOWUP_MOVED_TO_CRM=1 the school's old centre stays readable
 * (for 30 days, as a fallback) but nothing can be changed in it, new website leads are no longer copied into it, and its reminders stop,
 * because the CRM owns follow-ups, reminders and the lead intake from here on. Unset the variable to roll back.
 */
export const CRM_URL = 'https://crm.techadivas.com';
export const followupMoved = (env: Record<string, string | undefined> = process.env) => env.FOLLOWUP_MOVED_TO_CRM === '1';
