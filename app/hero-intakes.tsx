import {ArrowUpRight} from 'lucide-react';
import {heroIntakes} from '@/lib/intakes';

const LABEL = {ongoing: 'Ongoing', scheduled: 'Scheduled', planned: 'Planned'} as const;

/** "Now and next" under the hero headline: what is running, what is open or scheduled, and the planned programme. Each row opens its page. */
export async function HeroIntakes() {
  const items = await (async () => { try { const {database} = await import('@/lib/platform'); return await heroIntakes(database() as any); } catch { return await heroIntakes(null); } })();
  if (!items.length) return null;
  return <section className="ui-intakes" aria-labelledby="ui-intakes-h">
    <p id="ui-intakes-h" className="ui-intakes__h">Now and next</p>
    <ul>{items.map(i => <li key={i.kind + i.href}><a href={i.href}>
      <span className={'ui-st ui-st--' + i.status}>{LABEL[i.status]}</span>
      <span className="ui-intakes__t"><b>{i.title}</b><small>{i.when}{i.mode ? ' · ' + i.mode : ''}</small></span>
      <ArrowUpRight size={16} aria-hidden="true" />
    </a></li>)}</ul>
  </section>;
}
