import {courses, durationLabel, PUBLIC_HIDDEN} from './taxonomy';
import {CONTACT_PHONE, OFFICE_ADDRESS} from './site';

/**
 * The TCPS site (tcps.techadivas.com) is a separate site from the ADIVAS school site: its own course list, pages and sitemap, and no links to or from the school site.
 * It carries every course the school site leaves off (PUBLIC_HIDDEN in lib/taxonomy.ts: the school site teaches AI and full-stack only), so the two lists never overlap
 * and never drift apart. PLACEHOLDER: the owner has not yet confirmed the final TCPS list; to move a course, change the school list in lib/taxonomy.ts.
 */
export const tcpsCourses = courses.filter(c => PUBLIC_HIDDEN.has(c.id));
export const TCPS_COURSE_IDS: readonly string[] = tcpsCourses.map(c => c.id);
const IDS: ReadonlySet<string> = new Set(TCPS_COURSE_IDS);

/**
 * TCPS wording. PLACEHOLDER (code comment only, never printed on a page): the final TCPS name and copy are not yet decided by the owner.
 * Phone and address come from the shared constants in lib/site.ts (the same premises), so they cannot drift.
 */
export const TCPS_SITE = {
  name: 'TCPS Study Centre, Anna Nagar, Madurai',
  short: 'TCPS',
  tagline: 'Diploma and certificate courses in computing, accounting, programming and design.',
  phone: CONTACT_PHONE,
  address: `${OFFICE_ADDRESS.line1}, ${OFFICE_ADDRESS.line2}`,
};

/** True when this server is the TCPS site (APP_SURFACE=tcps). */
export const isTcps = () => process.env.APP_SURFACE === 'tcps';
/** Which website a public enquiry came from, decided on the server from the environment and never from the request. */
/** Null when this server has no fixed surface (local development, tests): then nothing is tagged and nothing is restricted. */
export type SiteName = 'tcps' | 'school' | 'corporate';
export const siteOfSurface = (): SiteName | null => ({tcps: 'tcps', education: 'school', engineering: 'corporate'} as Record<string, SiteName>)[process.env.APP_SURFACE ?? ''] ?? null;

export const isTcpsCourse = (id: string) => IDS.has(id);
export const tcpsCourseById = (id: string) => tcpsCourses.find(c => c.id === id);
export const tcpsDuration = (weeks: number) => durationLabel(weeks);
