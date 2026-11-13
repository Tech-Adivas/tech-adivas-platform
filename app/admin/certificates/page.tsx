'use client';
import {useState} from 'react';
import {Gate, Msg, api, useLoad} from '@/app/portal-kit';
import {Search} from 'lucide-react';
import {PageHeader} from '@/app/ds';

export default function Certificates() {
  const pick = useLoad<any>('/api/ops?op=pick');
  const [elig, setElig] = useState<any>(null);
  const [who, setWho] = useState({student: '', course: ''});
  const [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null);
  const list = useLoad<any>('/api/certs?op=list');
  async function withdraw(id: string) { const why = prompt('Why is this certificate being withdrawn? (at least 10 characters, kept in the audit log)'); if (!why) return; try { await api('/api/certs', {action: 'revoke', id, reason: why}, {reason: true}); setMsg({t: 'ok', m: 'Certificate withdrawn. A corrected one can now be issued.'}); list.reload(); } catch (err) { setMsg({t: 'err', m: (err as Error).message}); } }
  const [issued, setIssued] = useState(''), [qL, setQL] = useState(''), [qC, setQC] = useState('');
  const has = (text: string, q: string) => text.toLowerCase().includes(q.trim().toLowerCase());
  async function check(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget), student = String(f.get('student')), course = String(f.get('course'));
    setWho({student, course}); setIssued(''); setMsg(null);
    try { setElig(await api(`/api/certs?op=eligibility&studentId=${student}&courseId=${course}`)); } catch (err) { setMsg({t: 'err', m: (err as Error).message}); }
  }
  async function issue(override?: string) {
    try { const r = await api('/api/certs', {action: 'issue', studentId: who.student, courseId: who.course, overrideReason: override}); setIssued(r.verifyCode); setMsg({t: 'ok', m: 'Certificate issued.'}); } catch (err) { setMsg({t: 'err', m: (err as Error).message}); }
  }
  return (
    <main id="main" className="st">
      <PageHeader eyebrow="Records" title="Certificates" />
      <p>ADIVAS course-completion certificates. Check the completion requirements first. A certificate can be issued with an override only if you record the reason. Public verification shows the learner's name, the course and the date.</p>
      <Msg m={msg} />
      <Gate state={pick.state} error={pick.error} who="staff">{pick.data && <>
        <form onSubmit={check} className="ds-form ds-cert">
          {(() => { const ls = pick.data.learners.filter((l: any) => has(`${l.name} ${l.email}`, qL)), cs = pick.data.courses.filter((c: any) => has(c.title, qC)); return <>
          <div className="ds-field"><label htmlFor="cert-find-l">Find a learner</label><div className="sf"><Search size={16} aria-hidden="true" /><input type="search" id="cert-find-l" placeholder="Type a name or email" value={qL} onChange={e => setQL(e.target.value)} autoComplete="off" /></div>
            <label htmlFor="cert-l">Learner</label><select id="cert-l" name="student" required>{ls.map((l: any) => <option key={l.id} value={l.id}>{l.name} ({l.email})</option>)}</select>
            <small role="status">{ls.length} of {pick.data.learners.length} learners</small></div>
          <div className="ds-field"><label htmlFor="cert-find-c">Find a course</label><div className="sf"><Search size={16} aria-hidden="true" /><input type="search" id="cert-find-c" placeholder="Type a course name" value={qC} onChange={e => setQC(e.target.value)} autoComplete="off" /></div>
            <label htmlFor="cert-c">Course</label><select id="cert-c" name="course" required>{cs.map((c: any) => <option key={c.id} value={c.id}>{c.title}</option>)}</select>
            <small role="status">{cs.length} of {pick.data.courses.length} courses</small></div></>; })()}
          <p><button disabled={false}>Check requirements</button></p></form>
        {elig && <section className="db-hero"><h2>{elig.eligible ? 'Meets every requirement' : 'Requirements not yet met'}</h2>
          <ul>{elig.checks.map((c: any) => <li key={c.name}>{c.ok ? '✓' : '✗'} <strong>{c.name}</strong>: {c.detail}</li>)}</ul>
          {elig.eligible ? <button onClick={() => issue()}>Issue certificate</button> : <form onSubmit={e => { e.preventDefault(); void issue(String(new FormData(e.currentTarget).get('reason'))); }} style={{display: 'grid', gap: 8, maxWidth: 520}}>
            <label>Override reason (recorded in the audit log)<textarea name="reason" required minLength={10} rows={3} /></label><button>Issue with override</button></form>}
          {issued && <p>Verification code: <strong>{issued}</strong> · <a href={`/verify/${issued}`}>public page</a></p>}</section>}
      </>}</Gate>
      <section className="db-hero" aria-label="Issued certificates"><h2>Issued certificates</h2>
        <Gate state={list.state} error={list.error} who="staff">{list.data && (list.data.certificates.length ? <div className="st-wrap"><table><thead><tr><th scope="col">Learner</th><th scope="col">Course</th><th scope="col">Code</th><th scope="col">Issued</th><th scope="col"><span className="sr-only">Action</span></th></tr></thead><tbody>
          {list.data.certificates.map((c: any) => <tr key={c.id}><td>{c.learner}</td><td>{c.course_title}</td><td><a href={`/verify/${c.verify_code}`}>{c.verify_code}</a></td><td>{new Date(Number(c.issued_at)).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric'})}{c.override_reason ? <><br /><small>Issued by override</small></> : null}</td><td>{c.revoked_at ? <em>Withdrawn</em> : <button type="button" className="sec" onClick={() => void withdraw(c.id)}>Withdraw</button>}</td></tr>)}</tbody></table></div> : <p>No certificates have been issued yet.</p>)}</Gate></section>
    </main>
  );
}
