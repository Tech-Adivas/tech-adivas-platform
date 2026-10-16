'use client';
import {useState} from 'react';
import {Gate, Msg, api, useLoad} from '@/app/portal-kit';
import {PageHeader} from '@/app/ds';

export default function Guardians() {
  const pick = useLoad<any>('/api/ops?op=pick');
  const [student, setStudent] = useState('');
  const list = useLoad<any>(student ? `/api/guardians?student=${student}` : null, [student]);
  const [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null);
  const [edit, setEdit] = useState<string | null>(null);
  const [temp, setTemp] = useState<{email: string; password: string} | null>(null);
  async function link(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget);
    try {
      const r = await api('/api/guardians', {action: 'link', studentId: student, name: f.get('name'), email: f.get('email'), phone: f.get('phone'), relationship: f.get('relationship'), learnerConsent: f.get('consent') === 'on', consentNote: f.get('note')});
      setTemp(r.tempPassword ? {email: String(f.get('email')), password: r.tempPassword} : null);
      setMsg({t: 'ok', m: r.tempPassword ? 'Guardian linked. Give them the temporary password below in person; it is shown only once.' : 'Guardian linked to the existing parent account.'}); list.reload(); (e.target as HTMLFormElement).reset();
    } catch (err) { setMsg({t: 'err', m: (err as Error).message}); }
  }
  return (
    <main id="main" className="st">
      <PageHeader eyebrow="Records" title="Guardians" />
      <p>Link a parent or guardian to a learner after you have checked their identity in person or from the admission records. A guardian sees only linked learners' attendance, progress, released results and trainer feedback. For learners who are not school students, record the learner's own consent.</p>
      <Msg m={msg} />
      <Gate state={pick.state} error={pick.error} who="staff">{pick.data && <>
        <label>Learner <select value={student} onChange={e => { setStudent(e.target.value); setTemp(null); setMsg(null); }}><option value="">Choose a learner…</option>{pick.data.learners.map((l: any) => <option key={l.id} value={l.id}>{l.name} ({l.email})</option>)}</select></label>
        {student && <>
          <h2>Current guardians</h2>
          <Gate state={list.state} error={list.error} who="staff">{list.data && (list.data.guardians.length ? <ul>{list.data.guardians.map((g: any) => <li key={g.id}>{g.name} · {({mother: 'Mother', father: 'Father', guardian: 'Guardian', other: 'Other'} as Record<string, string>)[g.relationship] || g.relationship} · {g.email} · {g.phone}{g.learner_consent ? ' · learner consent recorded' : ''} <button className="sec" aria-expanded={edit === g.id} onClick={() => setEdit(edit === g.id ? null : g.id)}>Edit</button> <button className="sec" onClick={() => { const why = window.prompt('Reason for ending this guardian access?'); if (why) api('/api/guardians', {action: 'revoke', id: g.id, reason: why}).then(() => { setMsg({t: 'ok', m: 'Access ended.'}); list.reload(); }).catch(err => setMsg({t: 'err', m: err.message})); }}>End access</button>
            {edit === g.id && <form aria-label={'Edit ' + g.name} style={{display: 'grid', gap: 8, maxWidth: 560, margin: '8px 0 16px'}} onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); api('/api/guardians', {action: 'update', id: g.id, relationship: f.get('relationship'), phone: f.get('phone'), email: f.get('email')}).then(() => { setMsg({t: 'ok', m: 'Guardian details updated.'}); setEdit(null); list.reload(); }).catch(err => setMsg({t: 'err', m: err.message})); }}>
              <label>Relationship<select name="relationship" defaultValue={g.relationship}><option value="mother">Mother</option><option value="father">Father</option><option value="guardian">Guardian</option><option value="other">Other</option></select></label>
              <label>Phone<input name="phone" required defaultValue={g.phone} /></label>
              <label>Email <span>(used to sign in)</span><input name="email" type="email" required defaultValue={g.email} /></label>
              <p className="cc-note">Phone and email belong to the guardian's account, so the change applies to every learner they are linked to.</p>
              <p><button>Save changes</button> <button type="button" className="sec" onClick={() => setEdit(null)}>Cancel</button></p>
            </form>}</li>)}</ul> : <p>None yet.</p>)}</Gate>
          <h2>Link a guardian</h2>
          <form onSubmit={link} style={{display: 'grid', gap: 8, maxWidth: 560}}>
            <label>Guardian's name<input name="name" minLength={2} maxLength={100} /></label>
            <label>Email<input name="email" type="email" required /></label>
            <label>Phone<input name="phone" /></label>
            <label>Relationship<select name="relationship"><option value="mother">Mother</option><option value="father">Father</option><option value="guardian">Guardian</option><option value="other">Other</option></select></label>
            <label><input type="checkbox" name="consent" /> The learner (not a school student) has agreed to share their progress with this guardian</label>
            <label>Consent note (how and when)<input name="note" maxLength={300} /></label>
            <p className="cc-note">Name and phone are needed only for a new guardian account. If the email already belongs to a parent account, that account is linked.</p>
            <button>Link guardian</button></form>
          {temp && <section className="db-hero" role="status"><h2>Temporary password (shown once)</h2><p>Account: <strong>{temp.email}</strong><br />Password: <strong style={{fontFamily: 'monospace'}}>{temp.password}</strong></p><p className="cc-note">The guardian must replace it at first sign-in at the learner sign-in page. Do not send it by message.</p></section>}
        </>}
      </>}</Gate>
    </main>
  );
}
