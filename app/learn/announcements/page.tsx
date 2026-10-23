'use client';
import {Megaphone} from 'lucide-react';
import {Gate, fmtDate, useLoad} from '@/app/portal-kit';
import {PageHeader, Card, Empty} from '@/app/ds';

/** Every announcement visible to this learner (their batches' and the all-learner ones), newest first. The dashboard shows only the latest three. */
export default function Announcements() {
  const {data, state, error} = useLoad<any>('/api/announcements?limit=50');
  const list: any[] = data?.announcements ?? [];
  return (
    <main id="main" className="st ds-page">
      <PageHeader eyebrow="Learning" title="Announcements" subtitle="Notices from your trainers and the institute." />
      <Gate state={state} error={error}>
        {!list.length ? <Empty icon={Megaphone} title="No announcements" text="Notices for your batch appear here." /> : <Card title={`${list.length} announcement${list.length === 1 ? '' : 's'}`}><ul className="ds-list">{list.map((a: any) => <li key={a.id}><div><strong><Megaphone size={14} aria-hidden="true" /> {a.title}</strong><small>{a.batch ? `${a.batch} · ` : ''}{fmtDate(a.created)} · {a.author}</small><span className="ds-note">{a.body}</span></div></li>)}</ul></Card>}
      </Gate>
    </main>
  );
}
