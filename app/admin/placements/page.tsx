'use client';
import {useEffect, useState} from 'react';
import {PageHeader} from '@/app/ds';

async function api(url: string, body?: unknown) {
  const r = await fetch(url, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {cache: 'no-store'});
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || 'Request failed');
  return j;
}
const date = (ms: number) => new Date(Number(ms)).toLocaleDateString('en-IN', {day: 'numeric', month: 'short', year: 'numeric'});
const nextSteps: Record<string, string[]> = {applied: ['shortlisted', 'rejected'], shortlisted: ['interview', 'rejected'], interview: ['offered', 'rejected'], offered: ['joined', 'rejected']};

const L: Record<string, string> = {active: 'Active', inactive: 'Inactive', draft: 'Draft', published: 'Published', closed: 'Closed', job: 'Job', internship: 'Internship', apprenticeship: 'Apprenticeship', onsite: 'On-site', remote: 'Remote', hybrid: 'Hybrid', applied: 'Applied', shortlisted: 'Shortlisted', interview: 'Interview', offered: 'Offered', joined: 'Joined', rejected: 'Not selected', withdrawn: 'Withdrawn'};
const lab = (v: string) => L[v] || v;

export default function Placements() {
  const [tab, setTab] = useState<'employers' | 'openings' | 'outcomes'>('employers');
  const [employers, setEmployers] = useState<any[] | null>(null), [openings, setOpenings] = useState<any[]>([]), [outcomes, setOutcomes] = useState<any[]>([]);
  const [apps, setApps] = useState<{id: string; rows: any[]} | null>(null);
  const [edit, setEdit] = useState<{kind: 'employer' | 'opening' | 'outcome'; row: any} | null>(null);
  const isoDay = (ms: number) => new Date(Number(ms) + 19_800_000).toISOString().slice(0, 10);
  const editing = (kind: string, id: string) => edit?.kind === kind && edit.row.id === id;
  const [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [denied, setDenied] = useState(false);
  const load = async () => {
    try { setEmployers((await api('/api/placement?op=employers')).employers); setOpenings((await api('/api/placement?op=staff-openings')).openings); setOutcomes((await api('/api/placement?op=outcomes')).outcomes); }
    catch (e) { if (/permission|Sign in/i.test((e as Error).message)) setDenied(true); else setMsg({t: 'err', m: (e as Error).message}); }
  };
  useEffect(() => { void load(); }, []);
  const run = async (fn: () => Promise<any>, ok: string) => { setMsg(null); try { const r = await fn(); setMsg({t: 'ok', m: ok}); await load(); return r; } catch (e) { setMsg({t: 'err', m: (e as Error).message}); } };
  const val = (f: FormData, k: string) => String(f.get(k) || '');

  if (denied) return <main id="main" className="st"><PageHeader eyebrow="Records" title="Placements" /><p role="alert">You do not have access to placement management.</p></main>;
  if (!employers) return <main id="main" className="st"><PageHeader eyebrow="Records" title="Placements" /><p role="status">{msg?.m || 'Loading…'}</p></main>;
  return (
    <main id="main" className="st">
      <PageHeader eyebrow="Records" title="Placements" />
      <p>Only real, recorded information appears here and on the public site. Public employer listings and placement figures each need a second person to check them.</p>
      {msg && <p className={'st-msg ' + msg.t} role={msg.t === 'err' ? 'alert' : 'status'}>{msg.m}</p>}
      <div role="tablist" aria-label="Placement sections" style={{display: 'flex', gap: 8, margin: '12px 0'}}>
        {(['employers', 'openings', 'outcomes'] as const).map(t => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? '' : 'sec'} onClick={() => { setTab(t); setApps(null); setEdit(null); }}>{t[0].toUpperCase() + t.slice(1)}</button>)}
      </div>

      {tab === 'employers' && <section>
        <form onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget), form = e.currentTarget; void run(() => api('/api/placement', {action: 'create-employer', name: val(f, 'name'), website: val(f, 'website'), contactName: val(f, 'cn'), contactEmail: val(f, 'ce'), notes: val(f, 'notes')}), 'Employer added.').then(r => r && form.reset()); }}>
          <h2>Add an employer</h2>
          <label>Name<input name="name" required /></label><label>Website <span>(https, optional)</span><input name="website" /></label>
          <label>Contact name<input name="cn" /></label><label>Contact email<input name="ce" type="email" /></label><label>Notes (internal)<textarea name="notes" rows={2} /></label>
          <p><button type="submit">Add</button></p>
        </form>
        <h2>Employers</h2>
        <div className="st-wrap"><table><thead><tr><th scope="col">Name</th><th scope="col">Status</th><th scope="col">Public listing</th><th scope="col">Actions</th></tr></thead><tbody>
          {employers.map(e => <tr key={e.id}><td>{e.name}<br /><small>{e.contact_name} {e.contact_email}</small></td><td>{lab(e.status)}</td>
            <td>{Number(e.public_listing) === 1 ? <>Listed<br /><small>{e.listing_evidence}</small></> : 'Not listed'}</td>
            <td>
              <button className="sec" aria-expanded={editing('employer', e.id)} onClick={() => setEdit(editing('employer', e.id) ? null : {kind: 'employer', row: e})}>Edit</button>{' '}
              {e.status !== 'active' && <button onClick={() => run(() => api('/api/placement', {action: 'employer-status', id: e.id, status: 'active'}), 'Marked active.')}>Mark active</button>}
              {e.status === 'active' && <button className="sec" onClick={() => run(() => api('/api/placement', {action: 'employer-status', id: e.id, status: 'inactive'}), 'Marked inactive; its openings were closed and any public listing removed.')}>Mark inactive</button>}{' '}
              {e.status === 'active' && Number(e.public_listing) !== 1 && <button onClick={() => { const ev = prompt('Evidence that this relationship is real (for example "signed MoU on file, 2026-09-01"). A different staff member than the one who added the employer must do this.'); if (ev) void run(() => api('/api/placement', {action: 'approve-listing', id: e.id, evidence: ev}), 'Listed publicly.'); }}>Approve public listing</button>}
              {Number(e.public_listing) === 1 && <button className="sec" onClick={() => run(() => api('/api/placement', {action: 'unlist', id: e.id}), 'Removed from the public list.')}>Remove listing</button>}
            </td></tr>)}
        </tbody></table></div>
        {edit?.kind === 'employer' && <form key={edit.row.id} aria-label={'Edit ' + edit.row.name} onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); void run(() => api('/api/placement', {action: 'update-employer', id: edit.row.id, name: val(f, 'name'), website: val(f, 'website'), contactName: val(f, 'cn'), contactEmail: val(f, 'ce'), notes: val(f, 'notes')}), 'Employer updated.').then(r => r && setEdit(null)); }}>
          <h3>Edit {edit.row.name}</h3>
          {Number(edit.row.public_listing) === 1 && <p className="cc-note">This employer is listed publicly. To change its name or website, remove the listing first.</p>}
          <label>Name<input name="name" required defaultValue={edit.row.name} /></label><label>Website <span>(https, optional)</span><input name="website" defaultValue={edit.row.website} /></label>
          <label>Contact name<input name="cn" defaultValue={edit.row.contact_name} /></label><label>Contact email<input name="ce" type="email" defaultValue={edit.row.contact_email} /></label><label>Notes (internal)<textarea name="notes" rows={2} defaultValue={edit.row.notes} /></label>
          <p><button type="submit">Save changes</button>{' '}<button type="button" className="sec" onClick={() => setEdit(null)}>Cancel</button></p>
        </form>}</section>}

      {tab === 'openings' && <section>
        <form onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget), form = e.currentTarget; void run(() => api('/api/placement', {action: 'create-opening', employerId: val(f, 'emp'), title: val(f, 'title'), kind: val(f, 'kind'), location: val(f, 'loc'), mode: val(f, 'mode'), description: val(f, 'desc'), sourceNote: val(f, 'src'), applyBy: Date.parse(val(f, 'by') + 'T23:59:59+05:30')}), 'Opening saved as a draft.').then(r => r && form.reset()); }}>
          <h2>Add an opening</h2>
          <label>Employer<select name="emp" required defaultValue=""><option value="" disabled>Choose the employer…</option>{employers.filter(e => e.status === 'active').map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
          <label>Title<input name="title" required /></label>
          <label>Type<select name="kind"><option value="job">Job</option><option value="internship">Internship</option><option value="apprenticeship">Apprenticeship</option></select></label>
          <label>Mode<select name="mode"><option value="onsite">On-site</option><option value="remote">Remote</option><option value="hybrid">Hybrid</option></select></label>
          <label>Location<input name="loc" /></label><label>Apply by<input name="by" type="date" required /></label>
          <label>Description<textarea name="desc" rows={4} required /></label>
          <label>How do you know this opening is real? <span>(for example "email from HR, 2026-10-01")</span><input name="src" required /></label>
          <p><button type="submit">Save draft</button></p>
        </form>
        <h2>Openings</h2>
        <div className="st-wrap"><table><thead><tr><th scope="col">Opening</th><th scope="col">Status</th><th scope="col">Apply by</th><th scope="col">Applications</th><th scope="col">Actions</th></tr></thead><tbody>
          {openings.map(o => <tr key={o.id}><td>{o.title}<br /><small>{o.employer} · {lab(o.kind)}</small></td><td>{lab(o.status)}</td><td>{date(o.apply_by)}</td><td>{o.applications}</td><td>
            {o.status === 'draft' && <><button onClick={() => run(() => api('/api/placement', {action: 'publish-opening', id: o.id}), 'Published to opted-in learners.')}>Publish</button>{' '}
              <button className="sec" aria-expanded={editing('opening', o.id)} onClick={() => setEdit(editing('opening', o.id) ? null : {kind: 'opening', row: o})}>Edit</button>{' '}
              <button className="sec" onClick={() => { if (confirm(`Delete the draft "${o.title}"? Learners have never seen it.`)) void run(() => api('/api/placement', {action: 'delete-opening', id: o.id}), 'Draft deleted.').then(() => setEdit(null)); }}>Delete draft</button></>}{' '}
            {o.status !== 'closed' && <button className="sec" onClick={() => run(() => api('/api/placement', {action: 'close-opening', id: o.id}), 'Closed.')}>Close</button>}{' '}
            <button className="sec" onClick={async () => setApps({id: o.id, rows: (await api('/api/placement?op=staff-applications&id=' + o.id)).applications})}>View applications</button></td></tr>)}
        </tbody></table></div>
        {edit?.kind === 'opening' && <form key={edit.row.id} aria-label={'Edit ' + edit.row.title} onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); void run(() => api('/api/placement', {action: 'update-opening', id: edit.row.id, employerId: val(f, 'emp'), title: val(f, 'title'), kind: val(f, 'kind'), location: val(f, 'loc'), mode: val(f, 'mode'), description: val(f, 'desc'), sourceNote: val(f, 'src'), courseIds: JSON.parse(edit.row.course_ids || '[]'), applyBy: Date.parse(val(f, 'by') + 'T23:59:59+05:30')}), 'Draft opening updated.').then(r => r && setEdit(null)); }}>
          <h3>Edit draft: {edit.row.title}</h3>
          <label>Employer<select name="emp" required defaultValue={edit.row.employer_id}>{employers.filter(e => e.status === 'active' || e.id === edit.row.employer_id).map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
          <label>Title<input name="title" required defaultValue={edit.row.title} /></label>
          <label>Type<select name="kind" defaultValue={edit.row.kind}><option value="job">Job</option><option value="internship">Internship</option><option value="apprenticeship">Apprenticeship</option></select></label>
          <label>Mode<select name="mode" defaultValue={edit.row.mode}><option value="onsite">On-site</option><option value="remote">Remote</option><option value="hybrid">Hybrid</option></select></label>
          <label>Location<input name="loc" defaultValue={edit.row.location} /></label><label>Apply by<input name="by" type="date" required defaultValue={isoDay(edit.row.apply_by)} /></label>
          <label>Description<textarea name="desc" rows={4} required defaultValue={edit.row.description} /></label>
          <label>How do you know this opening is real?<input name="src" required defaultValue={edit.row.source_note} /></label>
          <p><button type="submit">Save changes</button>{' '}<button type="button" className="sec" onClick={() => setEdit(null)}>Cancel</button></p>
        </form>}
        {apps && <section aria-label="Applications"><h3>Applications</h3>{!apps.rows.length ? <p>None yet.</p> : <ul>{apps.rows.map(a => <li key={a.id} style={{margin: '0 0 10px'}}>
          <strong>{a.learner}</strong> ({a.courses || 'no course'}) · {lab(a.status)}{a.headline ? ` · ${a.headline}` : ''}{a.note && <><br /><em>“{a.note}”</em></>}<br />
          {(nextSteps[a.status] || []).map(st => <button key={st} className="sec" onClick={() => run(async () => { await api('/api/placement', {action: 'set-status', id: a.id, status: st}); setApps({id: apps.id, rows: (await api('/api/placement?op=staff-applications&id=' + apps.id)).applications}); }, `Moved to ${lab(st)}.`)}>Move to {lab(st)}</button>)}
          {a.status === 'joined' && <button onClick={() => { const emp = employers.find(e => e.name === openings.find(o => o.id === apps.id)?.employer); const ev = prompt('Evidence you have seen (for example "offer letter, 2026-10-20")'); const start = prompt('Start date (YYYY-MM-DD)'); if (ev && start && emp) void run(() => api('/api/placement', {action: 'record-outcome', learnerId: a.learner_id, employerId: emp.id, roleTitle: openings.find(o => o.id === apps.id).title, kind: openings.find(o => o.id === apps.id).kind, startDate: start, evidence: ev, applicationId: a.id}), 'Placement recorded. The learner will be asked to confirm; another staff member must verify it.'); }}>Record placement</button>}
        </li>)}</ul>}</section>}
      </section>}

      {tab === 'outcomes' && <section><h2>Placement records</h2>
        <p>A record counts in public figures only after a different staff member verifies it and the learner confirms it.</p>
        <div className="st-wrap"><table><thead><tr><th scope="col">Learner</th><th scope="col">Role</th><th scope="col">Evidence</th><th scope="col">Verified</th><th scope="col">Learner confirmed</th><th scope="col">Actions</th></tr></thead><tbody>
          {outcomes.map(o => o.voided_at ? <tr key={o.id}><td>{o.learner}</td><td><s>{o.role_title}</s><br /><small>{o.employer} · {lab(o.kind)} · {o.start_date}</small></td><td>{o.evidence}</td><td colSpan={3}>Voided on {date(o.voided_at)}<br /><small>{o.void_reason}</small></td></tr>
            : <tr key={o.id}><td>{o.learner}</td><td>{o.role_title}<br /><small>{o.employer} · {lab(o.kind)} · {o.start_date}</small></td><td>{o.evidence}</td>
            <td>{o.verified_by ? 'Yes' : <button onClick={() => run(() => api('/api/placement', {action: 'verify-outcome', id: o.id}), 'Verified.')}>Verify</button>}</td>
            <td>{o.learner_confirmed_at ? 'Yes' : 'Not yet'}</td>
            <td>{o.verified_by ? <small>Verified records are final.</small> : <><button className="sec" aria-expanded={editing('outcome', o.id)} onClick={() => setEdit(editing('outcome', o.id) ? null : {kind: 'outcome', row: o})}>Edit</button>{' '}
              <button className="sec" onClick={() => { const why = prompt('Why is this record being voided? It is kept for the record but never counted.'); if (why) void run(() => api('/api/placement', {action: 'void-outcome', id: o.id, reason: why}), 'Record voided.').then(() => setEdit(null)); }}>Void</button></>}</td></tr>)}
        </tbody></table></div>
        {edit?.kind === 'outcome' && <form key={edit.row.id} aria-label={'Edit placement record for ' + edit.row.learner} onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); void run(() => api('/api/placement', {action: 'update-outcome', id: edit.row.id, roleTitle: val(f, 'role'), kind: val(f, 'kind'), startDate: val(f, 'start'), evidence: val(f, 'ev')}), 'Record corrected. The learner will be asked to confirm it again.').then(r => r && setEdit(null)); }}>
          <h3>Edit placement record: {edit.row.learner}</h3>
          <label>Role<input name="role" required defaultValue={edit.row.role_title} /></label>
          <label>Type<select name="kind" defaultValue={edit.row.kind}><option value="job">Job</option><option value="internship">Internship</option><option value="apprenticeship">Apprenticeship</option></select></label>
          <label>Start date<input name="start" type="date" required defaultValue={edit.row.start_date} /></label>
          <label>Evidence<input name="ev" required defaultValue={edit.row.evidence} /></label>
          <p className="cc-note">Saving asks the learner to confirm the corrected record.</p>
          <p><button type="submit">Save changes</button>{' '}<button type="button" className="sec" onClick={() => setEdit(null)}>Cancel</button></p>
        </form>}</section>}
    </main>
  );
}
