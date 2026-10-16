'use client';
import {useState} from 'react';
import {Gate, Msg, api, useLoad} from '@/app/portal-kit';
import {PageHeader} from '@/app/ds';

export default function Certificates() {
  const pick = useLoad<any>('/api/ops?op=pick');
  const [elig, setElig] = useState<any>(null);
  const [who, setWho] = useState({student: '', course: ''});
  const [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null);
  const [issued, setIssued] = useState('');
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
        <form onSubmit={check} style={{display: 'grid', gap: 8, maxWidth: 520}}>
          <label>Learner<select name="student" required>{pick.data.learners.map((l: any) => <option key={l.id} value={l.id}>{l.name} ({l.email})</option>)}</select></label>
          <label>Course<select name="course" required>{pick.data.courses.map((c: any) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
          <button>Check requirements</button></form>
        {elig && <section className="db-hero"><h2>{elig.eligible ? 'Meets every requirement' : 'Requirements not yet met'}</h2>
          <ul>{elig.checks.map((c: any) => <li key={c.name}>{c.ok ? '✓' : '✗'} <strong>{c.name}</strong>: {c.detail}</li>)}</ul>
          {elig.eligible ? <button onClick={() => issue()}>Issue certificate</button> : <form onSubmit={e => { e.preventDefault(); void issue(String(new FormData(e.currentTarget).get('reason'))); }} style={{display: 'grid', gap: 8, maxWidth: 520}}>
            <label>Override reason (recorded in the audit log)<textarea name="reason" required minLength={10} rows={3} /></label><button>Issue with override</button></form>}
          {issued && <p>Verification code: <strong>{issued}</strong> · <a href={`/verify/${issued}`}>public page</a></p>}</section>}
      </>}</Gate>
    </main>
  );
}
