'use client';
import {useState} from 'react';
import {Gate, Msg, api, useLoad} from '@/app/portal-kit';
import {PassportView, passportNotice} from '@/app/passport-view';
import {PageHeader} from '@/app/ds';

export default function Passport() {
  const pp = useLoad<any>('/api/passport'), sh = useLoad<any>('/api/passport?op=shares');
  const [picked, setPicked] = useState<string[]>([]), [showName, setShowName] = useState(false), [days, setDays] = useState(90);
  const [link, setLink] = useState(''), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null);
  const courses: any[] = pp.data?.courses || [];
  const run = async (fn: () => Promise<any>) => { setMsg(null); try { return await fn(); } catch (e) { setMsg({t: 'err', m: (e as Error).message}); } };
  return (
    <>
      
      <main id="main" className="st ds-page">
        <PageHeader eyebrow="Grow" title="My Skill Passport" />
        <p><small>{passportNotice}</small></p>
        <Gate state={pp.state} error={pp.error}>{pp.data && <>
          <PassportView courses={courses} />
          <h2>Share your passport</h2>
          <p>Create a private link you can put on a CV or send to an employer. Only the courses you tick are shown, the link expires, and you can withdraw it any time.</p>
          <Msg m={msg} />
          <form onSubmit={e => { e.preventDefault(); void run(async () => { const r = await api('/api/passport', {action: 'share', courseIds: picked, showName, days}); setLink(location.origin + r.path); sh.reload(); }); }}>
            <fieldset><legend>Courses to include</legend>
              {courses.map(c => <label key={c.courseId} style={{display: 'block'}}><input type="checkbox" checked={picked.includes(c.courseId)} onChange={e => setPicked(e.target.checked ? [...picked, c.courseId] : picked.filter(x => x !== c.courseId))} /> {c.title}</label>)}
            </fieldset>
            <label style={{display: 'block'}}><input type="checkbox" checked={showName} onChange={e => setShowName(e.target.checked)} /> Show my name on the shared page</label>
            <label>Link works for (days)<input type="number" min={1} max={365} value={days} onChange={e => setDays(Number(e.target.value))} /></label>
            <p><button type="submit" disabled={!picked.length}>Create link</button></p>
          </form>
          {link && <p role="status">Your link (copy it now; it is not shown again): <br /><input readOnly value={link} onFocus={e => e.target.select()} style={{width: '100%'}} aria-label="Share link" /></p>}
          {sh.data && !!sh.data.shares.length && <><h3>Your links</h3><ul>{sh.data.shares.map((s: any) => <li key={s.id}>
            {s.courseIds.length} course{s.courseIds.length > 1 ? 's' : ''} · {s.status}{s.status === 'active' ? ` until ${new Date(s.expires).toLocaleDateString('en-IN')}` : ''}{' '}
            {s.status === 'active' && <button className="sec" onClick={() => run(async () => { await api('/api/passport', {action: 'revoke', id: s.id}); sh.reload(); })}>Withdraw</button>}</li>)}</ul></>}
        </>}</Gate>
      </main>
    </>
  );
}
