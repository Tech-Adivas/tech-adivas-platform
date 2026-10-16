'use client';
import {useEffect, useState} from 'react';
import {Msg, api} from '@/app/portal-kit';
import {Briefcase} from 'lucide-react';
import {Card, Empty, PageHeader} from '@/app/ds';

const when = (ms: number) => new Date(Number(ms)).toLocaleDateString('en-IN', {day: 'numeric', month: 'short', year: 'numeric'});

export default function Placements() {
  const [profile, setProfile] = useState<any>(null), [openings, setOpenings] = useState<any[]>([]), [apps, setApps] = useState<any[]>([]), [outs, setOuts] = useState<any[]>([]);
  const [headline, setHeadline] = useState(''), [prefs, setPrefs] = useState(''), [notes, setNotes] = useState<Record<string, string>>({}), [shares, setShares] = useState<Record<string, boolean>>({});
  const [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [fatal, setFatal] = useState('');
  const load = async () => {
    try {
      const p = await api('/api/placement?op=profile'); setProfile(p); setHeadline(p.headline); setPrefs(p.preferences);
      setApps((await api('/api/placement?op=applications')).applications); setOuts((await api('/api/placement?op=my-outcomes')).outcomes);
      setOpenings(p.optedIn ? (await api('/api/placement?op=openings')).openings : []);
    } catch (e) { setFatal((e as Error).message); }
  };
  useEffect(() => { void load(); }, []);
  const run = async (fn: () => Promise<any>, ok: string) => { setMsg(null); try { await fn(); setMsg({t: 'ok', m: ok}); await load(); } catch (e) { setMsg({t: 'err', m: (e as Error).message}); } };
  if (fatal) return <><main id="main" className="st ds-page"><PageHeader eyebrow="Grow" title="Placement support" /><p role="alert">{fatal}</p></main></>;
  if (profile?.schoolPathway) return <main id="main" className="st ds-page"><PageHeader eyebrow="Grow" title="Placement support" /><Card><Empty icon={Briefcase} title="Placement support is for college and professional learners" text={profile.message} action={<a className="ds-btn" href="/school/contact?interest=Course%20guidance">Speak to a counsellor</a>} /></Card></main>;
  if (!profile) return <><main id="main" className="st ds-page"><PageHeader eyebrow="Grow" title="Placement support" /><p role="status">Loading…</p></main></>;
  return (
    <>
      
      <main id="main" className="st ds-page">
        <PageHeader eyebrow="Grow" title="Placement support" />
        <p><small>ADIVAS shares openings that staff have recorded and checked. We cannot promise a job. Taking part is optional and you can stop at any time.</small></p>
        <Msg m={msg} />
        {!!outs.length && <section aria-labelledby="oc"><h2 id="oc">Placement records to confirm</h2>
          <p>Staff recorded the placements below. Please confirm they are correct. Only confirmed, verified placements are ever counted in public figures.</p>
          <ul>{outs.map(o => <li key={o.id}>{o.role_title} at {o.employer} ({o.kind}, from {o.start_date}){' '}
            {o.learner_confirmed_at ? <strong>Confirmed</strong> : <>
              <button onClick={() => run(() => api('/api/placement', {action: 'confirm-outcome', id: o.id}), 'Thank you, confirmed.')}>This is correct</button>{' '}
              <button className="sec" onClick={() => { if (confirm('Remove this record because it is not correct?')) void run(() => api('/api/placement', {action: 'dispute-outcome', id: o.id}), 'The record was removed.'); }}>This is not correct</button></>}</li>)}</ul></section>}

        <section aria-labelledby="pf"><h2 id="pf">Take part</h2>
          <p>{profile.optedIn ? 'You are taking part. You can see openings and apply.' : 'Switch this on to see openings and apply. Staff will see your name, your courses and what you write below when you apply. An employer can see an application only when you send it, and sees your email and phone only if you choose to share them with that application. Learners on the School pathway are never shown to employers.'}</p>
          <form onSubmit={e => { e.preventDefault(); void run(() => api('/api/placement', {action: 'save-profile', optedIn: true, headline, preferences: prefs}), 'Saved.'); }}>
            <label>One line about you <span>(optional)</span><input value={headline} maxLength={140} onChange={e => setHeadline(e.target.value)} style={{width: '100%'}} /></label>
            <label>What are you looking for? <span>(roles, places; optional)</span><textarea rows={2} maxLength={500} value={prefs} onChange={e => setPrefs(e.target.value)} style={{width: '100%'}} /></label>
            <p><button type="submit">{profile.optedIn ? 'Save' : 'Turn on placement support'}</button>{' '}
              {profile.optedIn && <button type="button" className="sec" onClick={() => { if (confirm('Stop taking part? Your open applications will be withdrawn.')) void run(() => api('/api/placement', {action: 'save-profile', optedIn: false, headline, preferences: prefs}), 'You have stopped taking part.'); }}>Stop taking part</button>}</p>
          </form></section>

        {profile.optedIn && <section aria-labelledby="op"><h2 id="op">Openings for you</h2>
          {!openings.length ? <p>No openings right now. New ones appear here when staff add them.</p> : openings.map(o => <article key={o.id} className="cc-week" style={{margin: '0 0 14px'}}>
            <h3>{o.title}</h3><p><strong>{o.employer}</strong> · {o.kind} · {o.mode}{o.location ? ` · ${o.location}` : ''} · apply by {when(o.apply_by)}</p>
            <p style={{whiteSpace: 'pre-wrap'}}>{o.description}</p>
            {o.my_status ? <p>Your application: <strong>{o.my_status}</strong></p> : <>
              <label>A short note to go with your application <span>(optional)</span><textarea rows={2} maxLength={1000} value={notes[o.id] || ''} onChange={e => setNotes({...notes, [o.id]: e.target.value})} style={{width: '100%'}} /></label>
              <label style={{display: 'flex', gap: 8, alignItems: 'center'}}><input type="checkbox" checked={!!shares[o.id]} onChange={e => setShares({...shares, [o.id]: e.target.checked})} /> Share my email and phone with this employer (leave off to be contacted through the institute)</label>
              <button onClick={() => run(() => api('/api/placement', {action: 'apply', opportunityId: o.id, note: notes[o.id] || '', shareContact: !!shares[o.id]}), 'Application sent.')}>Apply</button></>}
          </article>)}</section>}

        {!!apps.length && <section aria-labelledby="ap"><h2 id="ap">My applications</h2>
          <ul>{apps.map(a => <li key={a.id}>{a.title} at {a.employer}: <strong>{a.status}</strong> <small>(updated {when(a.updated)})</small>{' '}
            {['applied', 'shortlisted', 'interview', 'offered'].includes(a.status) && <button className="sec" onClick={() => run(() => api('/api/placement', {action: 'withdraw', id: a.id}), 'Withdrawn.')}>Withdraw</button>}</li>)}</ul></section>}
      </main>
    </>
  );
}
