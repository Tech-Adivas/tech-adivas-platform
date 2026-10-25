import type {CourseContent} from './course-content';

/** Short lines for a course card: what you ship, and either the entry-level roles the course's own career line names or, when it has none, the skills it tests. No pay or job-count figures. */
export function cardFacts(c: CourseContent | null | undefined): {ship?: string; roles?: string; skills?: string} {
  if (!c) return {};
  const ship = c.projects?.[0]?.title;
  for (const line of c.careerOutcomes ?? []) {
    const m = /\broles? such as (.+?)(?: that | who | and use | and need |\.|$)/i.exec(line);
    const parts = (m?.[1] ?? '').split(/,\s*(?:or\s+)?|\s+or\s+/i).map(s => s.trim()).filter(s => s.length >= 8);
    if (parts.length) return {ship, roles: parts.slice(0, 2).join(' · ')};
  }
  const count = new Map<string, number>();
  for (const q of c.questions ?? []) if (q.skill && /^[\x20-\x7E]+$/.test(q.skill)) count.set(q.skill, (count.get(q.skill) || 0) + 1);
  const skills = [...count].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k).join(' · ');
  return {ship, skills: skills || undefined};
}
