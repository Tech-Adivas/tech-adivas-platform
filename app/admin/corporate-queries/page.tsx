'use client';
import {useEffect, useState} from 'react';
import {PageHeader} from '@/app/ds';
import {Skeleton} from '@tech-adivas-tass/platform-kit/ui/skeleton';

type Q = {id: string; name: string; email: string; phone: string; interest: string; message: string; created: number};
async function call(url: string) {
  const r = await fetch(url, {cache: 'no-store'}), j = await r.json();
  if (!r.ok) throw new Error(j.error || 'Request failed');
  return j;
}
const when = (n: number) => new Date(n).toLocaleString('en-IN', {dateStyle: 'medium', timeStyle: 'short'});

export default function CorporateQueries() {
  const [rows, setRows] = useState<Q[] | null>(null), [next, setNext] = useState<number | null>(null), [denied, setDenied] = useState(false), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const load = async (before?: number) => {
    setBusy(true); setErr('');
    try { const j = await call('/api/corporate-queries' + (before ? `?before=${before}` : '')); setRows(r => (before && r ? [...r, ...j.queries] : j.queries)); setNext(j.next); }
    catch (e) { if (/permission|Sign in/i.test((e as Error).message)) setDenied(true); else setErr((e as Error).message); }
    finally { setBusy(false); }
  };
  useEffect(() => { void load(); }, []);
  if (denied) return <main id="main" className="st"><PageHeader eyebrow="Administration" title="Corporate queries" /><p role="alert">You do not have access to this page.</p></main>;
  return (
    <main id="main" className="st">
      <PageHeader eyebrow="Administration" title="Corporate queries" />
      <p>Messages sent through the Tech Adivas (corporate) website. Visible only to one authorised account. Each view is recorded in the audit log.</p>
      {err && <p className="st-msg err" role="alert">{err}</p>}
      {!rows ? <Skeleton /> : !rows.length ? <p>No corporate enquiries yet.</p> : (
        <div style={{overflowX: 'auto'}}><table><thead><tr><th>Received</th><th>From</th><th>Interest</th><th>Message</th></tr></thead><tbody>
          {rows.map(q => <tr key={q.id}><td>{when(q.created)}</td><td><strong>{q.name}</strong><br /><a href={`mailto:${q.email}`}>{q.email}</a><br />{q.phone}</td><td>{q.interest.replace(/^Engineering:\s*/, '')}</td><td style={{whiteSpace: 'pre-wrap', maxWidth: 480}}>{q.message}</td></tr>)}
        </tbody></table></div>)}
      {next !== null && <p><button className="sec" disabled={busy} onClick={() => void load(next)}>{busy ? 'Loading…' : 'Show older'}</button></p>}
    </main>
  );
}
