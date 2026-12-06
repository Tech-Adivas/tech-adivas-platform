'use client';
import {Heart, Users} from 'lucide-react';
import {Gate, useLoad} from '@/app/portal-kit';
import {Card, Empty, PageHeader} from '@/app/ds';

export default function ParentHome() {
  const {data, state, error} = useLoad<any>('/api/parent?op=children');
  return (
    <main id="main" className="ds-page">
      <PageHeader eyebrow="Family" title="Your children" subtitle="Progress, attendance and published results for children the institute has linked to your account. You cannot see their submitted work or any other learner." />
      <Gate state={state} error={error} who="staff">{data && (data.children.length ? <div className="ds-grid cols-3">{data.children.map((c: any) => (
        <Card key={c.id}>
          <div style={{display: 'flex', gap: 14, alignItems: 'center'}}>
            <span className="ds-avatar" aria-hidden="true">{String(c.name).split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase()}</span>
            <div><h2 style={{margin: 0, fontSize: '1.125rem', color: 'var(--ds-ink)'}}>{c.name}</h2><p style={{margin: '2px 0 0', color: 'var(--ds-muted)', fontSize: '.875rem'}}><Heart size={13} aria-hidden="true" style={{verticalAlign: '-2px'}} /> {c.relationship}</p></div>
          </div>
          <p style={{margin: '18px 0 0'}}><a className="ds-btn" href={`/parent/child/${c.id}`}>View progress</a></p>
        </Card>))}</div> : <Card><Empty icon={Users} title="No children are linked yet" text="Please contact the institute so they can link your child to this account." /></Card>)}</Gate>
    </main>
  );
}
