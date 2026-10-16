import type {CourseContent} from './course-content';

/** Shared weeks can span modules. Prefer topics explicitly assigned to a module so a public outline does not repeat another module's teaching. */
export function moduleTopics(c: CourseContent, moduleId: string): string[] {
  const index = c.modules.findIndex(m => m.id === moduleId);
  if (index < 0) return [];
  const syllabus = c.syllabus?.modules[index]?.units;
  if (syllabus?.length) return syllabus;
  const lessons = c.lessons.filter(l => l.module === moduleId);
  if (lessons.length) return [...new Set(lessons.map(l => l.title))];
  const module = c.modules[index];
  return [...new Set(module.weeks.flatMap(n => c.weeks.find(w => w.n === n)?.theory ?? []))];
}
