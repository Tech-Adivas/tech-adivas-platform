import {publicCourseById, durationLabel} from './taxonomy';
import {listedProgrammes} from './programmes';

/**
 * The home page's "Where are you starting from?" picker: one recommendation for each pair of answers. Every recommendation is a page that exists:
 * a public course, or the public programme. (Hidden programmes have no page, so they are never offered.) If a course is ever removed from the
 * public list, that answer falls back to the course list instead of a dead link.
 */
export type Profile = 'school' | 'college' | 'pro' | 'dev';
export type Exp = 'no' | 'little' | 'yes';
export type Rec = {kind: 'course' | 'programme'; id: string};
export type Resolved = {kind: 'course' | 'programme'; label: string; title: string; meta: string; href: string; cta: string};

const PROGRAMME: Rec = {kind: 'programme', id: 'fs-mse-ai'};
const c = (id: string): Rec => ({kind: 'course', id});
export const recommendations: Record<Profile, Record<Exp, Rec>> = {
  school:  {no: c('ai-everyday-basics'), little: c('ai-productivity'), yes: c('generative-ai')},
  college: {no: c('ai-prompt-engineering'), little: c('generative-ai'), yes: PROGRAMME},
  pro:     {no: c('ai-for-managers'), little: c('ai-workflow-automation'), yes: c('ai-agents-builder')},
  dev:     {no: c('frontend-development-with-ai'), little: c('mern-full-stack'), yes: PROGRAMME},
};

const FALLBACK: Resolved = {kind: 'course', label: 'Courses', title: 'Browse all courses', meta: 'Every public course', href: '/school/courses', cta: 'Browse courses'};

export function resolveRec(r: Rec): Resolved {
  if (r.kind === 'programme') {
    const p = listedProgrammes.find(x => x.slug === r.id);
    return p ? {kind: 'programme', label: 'Programme', title: p.title, meta: p.duration, href: '/school/programmes/' + p.slug, cta: 'View the programme'} : FALLBACK;
  }
  const course = publicCourseById(r.id);
  return course ? {kind: 'course', label: 'Course', title: course.title.split(' - ')[0], meta: durationLabel(course.weeks), href: '/school/courses/' + course.id, cta: 'View the course'} : FALLBACK;
}

/** Keyed "profile:experience", resolved on the server so the browser gets titles and links, never ids it cannot check. */
export function pathwayRecs(): Record<string, Resolved> {
  const out: Record<string, Resolved> = {};
  for (const p of Object.keys(recommendations) as Profile[]) for (const e of Object.keys(recommendations[p]) as Exp[]) out[`${p}:${e}`] = resolveRec(recommendations[p][e]);
  return out;
}
