import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import type {CourseContent} from './course-content';

/** Build-time loader (course pages are statically generated). Returns null when no content has been authored yet. */
export function loadCourseContent(id: string): CourseContent | null {
  if (!/^[a-z0-9-]+$/.test(id)) return null;
  const file = join(process.cwd(), 'content', 'courses', id + '.json');
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as CourseContent) : null;
}
