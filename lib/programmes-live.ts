import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {liveOverlay} from './content-store';
import {applyProgramme} from './programme-content';
import {listedProgrammes, type Programme} from './programmes';

/**
 * The public programmes as visitors see them: the baseline data, with a published studio version applied on top.
 * Same cache and same fallback as course content: if the database is unreachable the last known version (or the baseline) is served.
 * Only listed programmes appear; the fee and identity fields always come from the baseline.
 */
export async function liveProgrammes(db?: Db): Promise<Programme[]> {
  const over = await liveOverlay(db);
  return listedProgrammes.map(p => applyProgramme(p, over.get(p.code)));
}
export async function liveProgrammeBySlug(slug: string, db?: Db): Promise<Programme | undefined> {
  return (await liveProgrammes(db)).find(p => p.slug === slug);
}
