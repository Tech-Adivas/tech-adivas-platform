import type {OpenBatch} from './fee-explorer';
/**
 * Batches a visitor may be told about: open for admission, not yet started or just starting, for public courses. Only the course, mode and start date leave the server:
 * never the trainer, the room, the capacity or the batch code. A failure to reach the database means no batches are shown, never an error page.
 */
export async function publicOpenBatches(now = Date.now()): Promise<OpenBatch[]> {
  try {
    const {database} = await import('@tech-adivas-tass/platform-kit/lib/platform');
    const {isPublicCourse} = await import('./taxonomy');
    const rows = (await database().prepare("SELECT id,course_id,mode,starts_on FROM batches WHERE status='open' AND starts_on>=? ORDER BY starts_on LIMIT 200").bind(now - 86_400_000).all<{id: string; course_id: string; mode: string; starts_on: unknown}>()).results;
    return rows.filter(r => isPublicCourse(r.course_id) && ['online', 'offline', 'hybrid'].includes(r.mode)).map(r => ({id: r.id, courseId: r.course_id, mode: r.mode, startsOn: Number(r.starts_on)}));
  } catch { return []; }
}
