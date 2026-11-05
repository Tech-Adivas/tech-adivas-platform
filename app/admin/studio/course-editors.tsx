'use client';
import {useEffect, useState} from 'react';

/** Who may edit this course in the studio. Shown only to roles that manage courses; trainers see just the courses they are assigned. */
export function CourseEditors({courseId}: {courseId: string}) {
  const [d, setD] = useState<any>(null), [msg, setMsg] = useState(''), [pick, setPick] = useState(''), [busy, setBusy] = useState(false);
  const load = () => fetch('/api/studio?op=editors&id=' + encodeURIComponent(courseId), {cache: 'no-store'}).then(r => r.ok ? r.json() : null).then(setD).catch(() => setD(null));
  useEffect(() => { setD(null); setMsg(''); void load(); }, [courseId]);
  if (!d) return null;   // no permission to manage editors (or still loading): nothing to show
  async function change(trainerId: string, enabled: boolean) {
    setBusy(true); setMsg('');
    const r = await fetch('/api/studio', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'editor', courseId, trainerId, enabled})});
    const j = await r.json().catch(() => ({}));
    setMsg(r.ok ? (enabled ? 'Trainer added. They were notified.' : 'Access removed.') : (j.error || 'Something went wrong.')); setPick(''); setBusy(false); void load();
  }
  return (
    <section className="stl-editors" aria-labelledby="ce-h">
      <h3 id="ce-h">Who can edit this course</h3>
      <p className="stl-count">Academic and administrator roles can always edit. A trainer can edit only the courses listed here, and still needs a reviewer to approve and publish.</p>
      {d.editors.length ? <ul>{d.editors.map((t: any) => <li key={t.id}>{t.name} <small>{t.email}</small> <button type="button" className="sec sm" disabled={busy} onClick={() => change(t.id, false)}>Remove</button></li>)}</ul> : <p>No trainer is assigned yet.</p>}
      <div className="stl-editors__add"><label>Add a trainer<select value={pick} onChange={e => setPick(e.target.value)}><option value="">Choose a trainer</option>{d.candidates.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
        <button type="button" disabled={!pick || busy} onClick={() => change(pick, true)}>Add</button></div>
      {msg && <p role="status">{msg}</p>}
    </section>
  );
}
