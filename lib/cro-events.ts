/**
 * Conversion events (owner brief 35). The database only allows the fixed event names in lib/events.ts, and no schema change is made, so each conversion event is
 * stored as an existing name plus a short code in `ref`, with optional campaign codes after "~":  <code>~<utm_source>~<utm_medium>~<utm_campaign>.
 * Counts only: no person, no address, no typed text. A WhatsApp click is a click, never a lead (a lead exists when the form is sent or staff log it).
 */
export const CRO_EVENTS = {
  home_view: ['goal', 'home-view'],
  hero_whatsapp_click: ['whatsapp_click', 'hero'],
  sticky_whatsapp_click: ['whatsapp_click', 'sticky'],
  path_whatsapp_click: ['whatsapp_click', 'path'],
  course_whatsapp_click: ['whatsapp_click', 'course'],        // + ":<course id>"
  counselling_request_click: ['whatsapp_click', 'counselling'],
  course_interest_selected: ['goal', 'interest'],             // + ":<ai|fullstack|data|cloud>"
  recommended_course_click: ['goal', 'rec'],                  // + ":<course id>"
  fee_whatsapp_click: ['whatsapp_click', 'fee'],
  offer_whatsapp_click: ['whatsapp_click', 'offer'],
  fee_explorer_start: ['goal', 'fee-start'],                  // the visitor chose a course in the fee explorer
  fee_enquiry_click: ['goal', 'fee-enquiry'],                 // Request Fee Details / Request a written quotation
  explore_courses_click: ['goal', 'explore-courses'],
  finder_result_view: ['goal', 'result-view'],
  learning_path_started: ['path_start', ''],
  learning_path_completed: ['path_done', ''],
} as const;
export type CroEvent = keyof typeof CRO_EVENTS;
export const isCro = (n: string): n is CroEvent => Object.prototype.hasOwnProperty.call(CRO_EVENTS, n);
/** Stored events that may carry campaign codes. */
export const UTM_EVENTS: ReadonlySet<string> = new Set(['whatsapp_click', 'path_start', 'path_done', 'goal']);

/** The stored name and ref for an event; `detail` (course id or interest id) is added after a colon where the event takes one. */
export function toStored(name: string, detail = ''): {name: string; ref: string} {
  if (!isCro(name)) return {name, ref: detail};
  const [n, base] = CRO_EVENTS[name];
  return {name: n, ref: detail && /^[a-z0-9-]{1,100}$/.test(detail) && (base === 'course' || base === 'interest' || base === 'rec') ? base + ':' + detail : base};
}

/** One campaign code: lower case, only letters, digits, "_" and "-", at most 24 characters. Anything else becomes "-". */
export const cleanCode = (v: unknown) => String(v ?? '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);
/** "source~medium~campaign" from a query string, or '' when none of the three is present. */
export function utmFromSearch(search: string): string {
  const q = new URLSearchParams(search), p = ['utm_source', 'utm_medium', 'utm_campaign'].map(k => cleanCode(q.get(k)));
  return p.some(Boolean) ? p.join('~') : '';
}
const CODE = /^[a-z0-9_-]{0,24}$/;
/** Splits a stored ref into its code and validated campaign codes; null when malformed. */
export function splitRef(ref: string): {base: string; utm: string[]} | null {
  const parts = ref.split('~');
  if (parts.length !== 1 && parts.length !== 4) return null;
  if (!parts.slice(1).every(p => CODE.test(p)) || (parts.length === 4 && !parts.slice(1).some(Boolean))) return null;
  return {base: parts[0], utm: parts.slice(1)};
}
