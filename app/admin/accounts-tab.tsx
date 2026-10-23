'use client';
import Link from 'next/link';
import {useEffect, useState} from 'react';
import {Check, Plus, Save} from 'lucide-react';
import * as V from '@/lib/validate';
import {roleLabel} from '@/lib/nav';
import {FieldError, aria} from '@/app/fields';

type Ctx = {data: any; busy: boolean; run: (fn: () => Promise<void>) => Promise<void>; call: (path: string, body?: unknown) => Promise<any>; refresh: () => Promise<void>; setNotice: (m: string) => void;
  temporary: any; setTemporary: (t: any) => void; editing: any; setEditing: (a: any) => void};

const ROLES: [string, string][] = [['learner', 'Learner'], ['trainer', 'Trainer'], ['counsellor', 'Counsellor'], ['finance_admin', 'Finance administrator'], ['academic_head', 'Academic head']];
const roleOptions = (superLevel: boolean, editing: boolean, role = ''): [string, string][] => [...ROLES, ...(!editing || role === 'recruiter' ? [['recruiter', 'Recruiter (an employer\'s login)'] as [string, string]] : []), ...(superLevel || editing ? [['institute_admin', 'Institute administrator'], ['super_admin', 'Super administrator']] as [string, string][] : []), ...(editing ? [['admin', 'Administrator (original owner account)'] as [string, string]] : [])];

function useAccountForm(domains: string[]) {
  const [errs, setErrs] = useState<Record<string, string>>({});
  const clear = (n: string) => setErrs(e => { if (!(n in e)) return e; const {[n]: _, ...rest} = e; return rest; });
  /** Checks every field with the same rules as the server; returns the clean values, or shows each problem beside its field. */
  function check(f: FormData) {
    const role = String(f.get('role') || 'learner');
    const c = V.check({name: V.name(f.get('name'), 'Full name'), email: V.email(f.get('email')), phone: V.phone(f.get('phone')), place: V.placeName(f.get('place'), 'Place'), role: V.oneOf(role, [...ROLES.map(r => r[0]), 'recruiter', 'institute_admin', 'super_admin', 'admin'] as const, 'Account role'),
      audience: V.oneOf(f.get('audience') || 'college', ['school', 'college', 'professional'] as const, 'Learner pathway')});
    const found: Record<string, string> = c.ok ? {} : {...c.errors};
    if (c.ok) { const w = V.workEmail(c.values.email, c.values.role, domains); if (!w.ok) found.email = w.error; }
    setErrs(found); return Object.keys(found).length ? null : (c as {ok: true; values: Record<string, string>}).values;
  }
  return {errs, setErrs, clear, check};
}

function Fields({id, errs, defaults, superLevel, editing, domains, role, setRole, employers}: {id: string; errs: Record<string, string>; defaults?: any; superLevel: boolean; editing: boolean; domains: string[]; role: string; setRole: (r: string) => void; employers?: {id: string; name: string}[]}) {
  const staff = !(V.PUBLIC_ROLES as readonly string[]).includes(role);
  return <>
    <label>Full name<input name="name" required maxLength={100} autoComplete="off" defaultValue={defaults?.name} {...aria(id + '-name', errs.name)} /><FieldError id={id + '-name'} error={errs.name} /></label>
    <label>Email<input name="email" required type="email" maxLength={254} autoComplete="off" defaultValue={defaults?.email} placeholder={staff ? `name${domains[0] ? '@' + domains[0] : '@company.com'}` : 'name@example.com'} {...aria(id + '-email', errs.email)} /><FieldError id={id + '-email'} error={errs.email} />
      <small>{staff ? `Staff need a company address (${domains.map(d => '@' + d).join(' or ')}).` : 'Learners and parents may use any email address.'}</small></label>
    <label>Phone<input name="phone" required type="tel" maxLength={25} autoComplete="off" defaultValue={defaults?.phone} placeholder="10-digit mobile" {...aria(id + '-phone', errs.phone)} /><FieldError id={id + '-phone'} error={errs.phone} /></label>
    <label>Place<input name="place" required maxLength={100} autoComplete="off" defaultValue={defaults?.place} {...aria(id + '-place', errs.place)} /><FieldError id={id + '-place'} error={errs.place} /></label>
    <label>Account role<select name="role" value={role} onChange={e => setRole(e.target.value)}>{roleOptions(superLevel, editing, role).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
    {role === 'recruiter' && !editing && <label>Employer<select name="employerId" defaultValue="" {...aria(id + '-employer', errs.employerId)}><option value="">Choose the employer…</option>{(employers || []).map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select><FieldError id={id + '-employer'} error={errs.employerId} /><small>The recruiter sees only the people who apply to this employer's openings. {employers && !employers.length ? 'Add the employer under Placements first.' : ''}</small></label>}
    <label>Learner pathway<select name="audience" defaultValue={defaults?.audience || 'college'} disabled={role !== 'learner' && !editing}><option value="school">School student</option><option value="college">College student</option><option value="professional">Working professional</option></select><small>Used for learners only.</small></label>
  </>;
}

export function AccountsTab({data, busy, run, call, refresh, setNotice, temporary, setTemporary, editing, setEditing}: Ctx) {
  const domains: string[] = data.staffDomains || ['techadivas.com'], superLevel = ['super_admin', 'admin'].includes(data.staff.role);
  const isSuper = data.staff.role === 'super_admin', [rolesFor, setRolesFor] = useState<any>(null), [picked, setPicked] = useState<string[]>([]), [rolesErr, setRolesErr] = useState('');
  const [q, setQ] = useState(''), [roleF, setRoleF] = useState(''), [stateF, setStateF] = useState('');
  const shown = data.accounts.filter((a: any) => (!roleF || a.role === roleF) && (!stateF || (stateF === 'disabled' ? !a.active : stateF === 'pending' ? a.active && a.invited_at && !a.activated_at : a.active && !(a.invited_at && !a.activated_at))) && (!q.trim() || (a.name + ' ' + a.email).toLowerCase().includes(q.trim().toLowerCase())));
  const choices = ['institute_admin', 'academic_head', 'finance_admin', 'trainer', 'counsellor'];
  const [employers, setEmployers] = useState<{id: string; name: string}[] | undefined>(undefined);
  const invite = useAccountForm(domains), edit = useAccountForm(domains), [role, setRole] = useState('learner'), [editRole, setEditRole] = useState(editing?.role || 'learner');

  useEffect(() => { if (role === 'recruiter' && !employers) fetch('/api/placement?op=employers', {cache: 'no-store'}).then(r => r.ok ? r.json() : {employers: []}).then(j => setEmployers((j.employers || []).map((x: any) => ({id: x.id, name: x.name})))).catch(() => setEmployers([])); }, [role, employers]);
  async function create(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = e.currentTarget, fd = new FormData(form), v = invite.check(fd); if (!v) return;
    if (v.role === 'recruiter' && !fd.get('employerId')) { invite.setErrs(e2 => ({...e2, employerId: 'Choose the employer this recruiter works for.'})); return; }
    await run(async () => { try { setTemporary(await call('/api/portal', {...v, action: 'admin-invite', employerId: String(fd.get('employerId') || '')})); form.reset(); setRole('learner'); await refresh(); } catch (x) { invite.setErrs(e2 => ({...e2, ...((x as any).fields || {})})); throw x; } });
  }
  async function update(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const v = edit.check(new FormData(e.currentTarget)); if (!v) return;
    await run(async () => { try { await call('/api/portal', {...v, action: 'admin-update', id: editing.id, base: editing.version}); setEditing(null); await refresh(); setNotice('Account updated. Sessions revoked; changed roles require password replacement and new assignments.'); } catch (x) { edit.setErrs(e2 => ({...e2, ...((x as any).fields || {})})); throw x; } });
  }

  return <>
    <div className="portal-title"><span className="eyebrow">ADMINISTRATION</span><h1>Accounts</h1><p>Invite people, set their role and manage access. Nobody is given a password: each person receives a one-time link to choose their own.</p></div>
    <section className="panel-card">
      <h2>Invite a person</h2>
      <form className="field-grid" onSubmit={create} onInput={e => invite.clear((e.target as HTMLInputElement).name)} noValidate>
        <Fields id="inv" errs={invite.errs} superLevel={superLevel} editing={false} domains={domains} role={role} setRole={setRole} employers={employers} />
        <p className="form-note field-span">Trainers and counsellors also need explicit assignments after they join. An administrator has institute-wide access. Many people at once: use <Link prefetch={false} href="/admin/bulk-accounts">Bulk accounts</Link>.</p>
        <div className="field-span"><button className="button primary" disabled={busy}>Send invitation <Plus size={17} /></button></div>
      </form>
    </section>
    {temporary && <div className="temporary-password" role="status"><h3>{temporary.emailQueued ? 'Invitation queued for sending' : 'Invitation link ready'}</h3><p>{temporary.emailQueued ? 'An email with a one-time link is on its way. You can also hand over the link below yourself.' : 'Email is not switched on for this site. Share this one-time link privately.'} It expires {new Date(temporary.expires).toLocaleString('en-IN')} and works once.</p>{temporary.inviteUrl ? <code style={{wordBreak: 'break-all'}}>{temporary.inviteUrl}</code> : <p>For this role the link is sent by e-mail only. If it does not arrive, ask a super administrator to resend it.</p>}<button className="button outline" onClick={() => setTemporary(null)}>Done <Check size={16} /></button></div>}
    {rolesFor && <section className="panel-card" key={'roles' + rolesFor.id}>
      <h2>Roles for {rolesFor.name}</h2>
      <p>Main role: <strong>{roleLabel[rolesFor.role] || rolesFor.role}</strong>. Tick any other roles this person may act as. They choose one from the account menu at the top; while acting as a role they have exactly that role's access, never a mix. Assignments such as a trainer's courses stay with the account.</p>
      <fieldset className="field-span"><legend>Also allowed to act as</legend>
        {choices.filter(r => r !== rolesFor.role).map(r => <label key={r} style={{display: 'flex', gap: 10, alignItems: 'center', margin: '6px 0'}}><input type="checkbox" checked={picked.includes(r)} onChange={e => setPicked(e.target.checked ? [...picked, r] : picked.filter(x => x !== r))} /> {roleLabel[r] || r}</label>)}
      </fieldset>
      {rolesErr && <p className="fld-err" role="alert">{rolesErr}</p>}
      <div className="content-actions"><button className="button primary" disabled={busy} onClick={() => void run(async () => { try { await call('/api/portal', {action: 'admin-set-roles', id: rolesFor.id, roles: picked}); setRolesFor(null); setRolesErr(''); await refresh(); setNotice('Roles saved.'); } catch (x) { setRolesErr((x as Error).message); throw x; } })}>Save roles <Save size={16} /></button><button type="button" className="button outline" onClick={() => setRolesFor(null)}>Cancel</button></div>
    </section>}
    {editing && <section className="panel-card" key={editing.id}>
      <h2>Edit {editing.name}</h2>
      <form className="field-grid" onSubmit={update} onInput={e => edit.clear((e.target as HTMLInputElement).name)} noValidate>
        <Fields id="edt" errs={edit.errs} defaults={editing} superLevel={superLevel} editing domains={domains} role={editRole} setRole={setEditRole} />
        <p className="field-span">Changing a role clears old assignments and requires password replacement. Changing a learner pathway clears the consent reference. Every edit revokes existing sessions.</p>
        <div className="field-span content-actions"><button className="button primary" disabled={busy}>Save changes <Save size={16} /></button><button type="button" className="button outline" onClick={() => setEditing(null)}>Cancel</button></div>
      </form>
    </section>}
    <h2 className="workspace-section-title">Institute accounts</h2>
    <div className="field-grid acct-filters" role="search" aria-label="Filter accounts">
      <label>Search<span className="sf"><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Name or email" maxLength={80} /></span></label>
      <label>Role<select value={roleF} onChange={e => setRoleF(e.target.value)}><option value="">All roles</option>{Object.keys(roleLabel).filter(r => data.accounts.some((a: any) => a.role === r)).map(r => <option key={r} value={r}>{roleLabel[r]}</option>)}</select></label>
      <label>Status<select value={stateF} onChange={e => setStateF(e.target.value)}><option value="">Any status</option><option value="active">Active</option><option value="pending">Invitation pending</option><option value="disabled">Disabled</option></select></label>
    </div>
    <p className="form-note" role="status" aria-live="polite">{shown.length} of {data.accounts.length} accounts{data.accounts.length >= 500 ? ' (the 500 most recent are loaded)' : ''}</p>
    <div className="data-table"><table><thead><tr><th>Person</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead><tbody>
      {shown.map((a: any) => <tr key={a.id}><td><strong>{a.name}</strong><small>{a.email}</small></td><td>{roleLabel[a.role] || a.role}<small>{a.role === 'learner' ? a.audience : 'Staff'}{a.extraRoles?.length ? ' · also ' + a.extraRoles.map((r: string) => roleLabel[r] || r).join(', ') : ''}</small></td><td>{!a.active ? 'Disabled' : a.invited_at && !a.activated_at ? 'Invitation pending' : 'Active'}</td>
        <td><div className="table-actions"><button disabled={busy || a.id === data.staff.id} onClick={() => { setEditing(a); setEditRole(a.role); }}>Edit</button>
          {isSuper && a.role !== 'learner' && a.role !== 'parent' && <button disabled={busy} onClick={() => { setRolesFor(a); setPicked(a.extraRoles || []); setRolesErr(''); setEditing(null); }}>Roles</button>}
          <button disabled={busy || a.id === data.staff.id} onClick={() => void run(async () => { await call('/api/portal', {action: 'admin-toggle', id: a.id, active: !a.active}); await refresh(); })}>{a.active ? 'Disable' : 'Enable'}</button>
          <button disabled={busy || a.id === data.staff.id} onClick={() => void run(async () => { if (window.confirm('Send a password reset link, stop the current password working and sign this person out everywhere?')) { setTemporary(await call('/api/portal', {action: 'admin-reset', id: a.id})); await refresh(); } })}>Send reset link</button>
          {a.invited_at && !a.activated_at && a.active ? <button disabled={busy} onClick={() => void run(async () => { setTemporary(await call('/api/portal', {action: 'admin-resend-invite', id: a.id})); await refresh(); })}>Resend invitation</button> : null}</div></td></tr>)}
    </tbody></table></div>
  </>;
}
