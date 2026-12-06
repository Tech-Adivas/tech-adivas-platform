'use client';
import {useState} from 'react';
import * as V from '@tech-adivas-tass/platform-kit/lib/validate';
import {FieldError, aria, serverFields} from '@tech-adivas-tass/platform-kit/ui/fields';
import {Gate, Msg, fmtDateTime, useLoad} from '@/app/portal-kit';
import {PageHeader} from '@/app/ds';

export default function Announcements() {
  const data = useLoad<any>('/api/announcements?op=staff');
  const [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [errs, setErrs] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false), [editing, setEditing] = useState<any>(null);
  const clear = (n: string) => setErrs(e => { if (!(n in e)) return e; const {[n]: _, ...rest} = e; return rest; });
  async function call(body: unknown) {
    const r = await fetch('/api/announcements', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}), j = await r.json();
    if (!r.ok) { const fe = serverFields(j); if (Object.keys(fe).length) setErrs(fe); throw new Error(j.error || 'Please try again.'); } return j;
  }
  async function post(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = e.currentTarget, f = new FormData(form);
    const c = V.check({title: V.line(f.get('title'), 3, 150, 'The title'), body: V.paragraph(f.get('body'), 1, 3000, 'The message')});
    if (!c.ok) { setErrs(c.errors); return; } setErrs({}); setBusy(true); setMsg(null);
    try { if (editing) { await call({action: 'edit', id: editing.id, title: c.values.title, body: c.values.body}); setMsg({t: 'ok', m: 'Announcement updated.'}); setEditing(null); form.reset(); data.reload(); return; } const j = await call({action: 'post', batchId: f.get('batchId') || null, title: c.values.title, body: c.values.body}); setMsg({t: 'ok', m: `Posted. ${j.notified} learner${j.notified === 1 ? '' : 's'} notified.`}); form.reset(); data.reload(); }
    catch (x) { setMsg({t: 'err', m: (x as Error).message}); } finally { setBusy(false); }
  }
  const d = data.data;
  return (
    <>      <main id="main" className="st">
        <PageHeader eyebrow="Teaching" title="Announcements" />
        <p className="cc-note">Write to one of your batches. Learners see it on their dashboard and get a notification.</p>
        <Msg m={msg} />
        <Gate state={data.state} error={data.error} who="staff">{d && <>
          {d.batches.length || d.canBroadcast ? <form key={editing?.id ?? 'new'} onSubmit={post} onInput={e => clear((e.target as HTMLInputElement).name)} noValidate style={{display: 'grid', gap: 10, maxWidth: 640}}>
            <label>To<select name="batchId" disabled={!!editing} defaultValue={d.batches[0]?.id ?? ''}>{d.batches.map((b: any) => <option key={b.id} value={b.id}>{b.code} · {b.course_title} ({b.members} learner{b.members === 1 ? '' : 's'})</option>)}{d.canBroadcast && <option value="">Every learner</option>}</select></label>
            <label>Title<input name="title" defaultValue={editing?.title ?? ''} maxLength={150} {...aria('an-e-title', errs.title)} /><FieldError id="an-e-title" error={errs.title} /></label>
            <label>Message<textarea name="body" defaultValue={editing?.body ?? ''} rows={5} maxLength={3000} {...aria('an-e-body', errs.body)} /><FieldError id="an-e-body" error={errs.body} /></label>
            <div style={{display: 'flex', gap: 8}}><button disabled={busy}>{busy ? (editing ? 'Saving…' : 'Posting…') : editing ? 'Save changes' : 'Post announcement'}</button>{editing && <button type="button" className="sec" onClick={() => { setEditing(null); setErrs({}); }}>Cancel</button>}</div>
          </form> : <p className="cc-note" role="status">You have no active batches yet, so there is no one to write to.</p>}
          <h2>Recently posted</h2>
          {d.posted.length ? <div className="st-wrap"><table><thead><tr><th scope="col">When</th><th scope="col">To</th><th scope="col">Announcement</th>{d.canBroadcast && <th scope="col">By</th>}<th scope="col" /></tr></thead><tbody>
            {d.posted.map((a: any) => <tr key={a.id}><td>{fmtDateTime(a.created)}</td><td>{a.batch || 'Every learner'}</td><td><strong>{a.title}</strong><br /><small>{a.body.slice(0, 160)}{a.body.length > 160 ? '…' : ''}</small></td>{d.canBroadcast && <td>{a.author}</td>}
              <td>{a.removed_at ? <small>Removed</small> : <><button className="sec" onClick={() => { setEditing(a); setMsg(null); window.scrollTo({top: 0, behavior: 'smooth'}); }}>Edit</button> <button className="sec" onClick={async () => { if (!confirm('Remove this announcement? Learners will no longer see it.')) return; try { await call({action: 'remove', id: a.id}); setMsg({t: 'ok', m: 'Announcement removed.'}); data.reload(); } catch (x) { setMsg({t: 'err', m: (x as Error).message}); } }}>Remove</button></>}</td></tr>)}</tbody></table></div> : <p>Nothing posted yet.</p>}
        </>}</Gate>
      </main>
    </>
  );
}
