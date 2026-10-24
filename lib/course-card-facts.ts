import type {CourseContent} from './course-content';

/** Short lines for a course card: what you ship, and the entry-level roles the course's own career line names, when it has one. No pay or job-count figures. */
export function cardFacts(c: CourseContent | null | undefined): {ship?: string; roles?: string} {
  if (!c) return {};
  const ship = c.projects?.[0]?.title;
  for (const line of c.careerOutcomes ?? []) {
    const m = /\broles? such as (.+?)(?: that | who | and use | and need |\.|$)/i.exec(line);
    const parts = (m?.[1] ?? '').split(/,\s*(?:or\s+)?|\s+or\s+/i).map(s => s.trim()).filter(s => s.length >= 8);
    if (parts.length) return {ship, roles: parts.slice(0, 2).join(' · ')};
  }
  return {ship};
}
