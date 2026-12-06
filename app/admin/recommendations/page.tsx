'use client';
import {useEffect, useState} from 'react';
import {PageHeader} from '@/app/ds';
import {Skeleton} from '@tech-adivas-tass/platform-kit/ui/skeleton';

async function call(url: string, body?: unknown) {
  const r = await fetch(url, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {cache: 'no-store'});
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || 'Request failed');
  return j;
}
const isValue = (k: string) => k === 'threshold_percent' || k === 'max_results';

export default function RecommendationRules() {
  const [rules, setRules] = useState<any[] | null>(null), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [denied, setDenied] = useState(false);
  const load = () => call('/api/recommendations').then(j => setRules(j.rules)).catch(e => /permission|Sign in/i.test(e.message) ? setDenied(true) : setMsg({t: 'err', m: e.message}));
  useEffect(() => { void load(); }, []);
  const save = async (e: React.FormEvent<HTMLFormElement>, key: string) => {
    e.preventDefault(); const f = new FormData(e.currentTarget);
    try { await call('/api/recommendations', {key, weight: Number(f.get('weight')), enabled: f.get('enabled') === 'on'}); setMsg({t: 'ok', m: 'Rule saved.'}); await load(); } catch (x) { setMsg({t: 'err', m: (x as Error).message}); }
  };
  if (denied) return <main id="main" className="st"><PageHeader eyebrow="Records" title="Recommendations" /><p role="alert">You do not have access to recommendation settings.</p></main>;
  if (!rules) return <main id="main" className="st"><PageHeader eyebrow="Records" title="Recommendations" />{msg?.m ? <p role="status">{msg?.m}</p> : <Skeleton />}</main>;
  return (
    <main id="main" className="st">
      <PageHeader eyebrow="Records" title="Course recommendation rules" />
      <p>These points decide what a learner sees under “Recommended for you”. A course must also be active, have a curriculum, not already be taken, and be within one level of what the learner studies. Every change is audited.</p>
      {msg && <p className={'st-msg ' + msg.t} role={msg.t === 'err' ? 'alert' : 'status'}>{msg.m}</p>}
      <div className="st-wrap"><table><thead><tr><th>Rule</th><th>What it does</th><th>{'Points / value'}</th><th>On</th><th /></tr></thead><tbody>
        {rules.map(r => <tr key={r.key}><td><strong>{r.label}</strong></td><td>{r.description}</td>
          <td colSpan={3}><form className="rec-form" onSubmit={e => void save(e, r.key)}>
            <input name="weight" type="number" min={r.key === 'max_results' ? 1 : 0} max={r.key === 'max_results' ? 10 : 100} defaultValue={r.weight} aria-label={`${r.label} ${isValue(r.key) ? 'value' : 'points'}`} style={{width: 80}} />
            <label><input name="enabled" type="checkbox" defaultChecked={!!r.enabled} /> On</label><button>Save</button></form></td></tr>)}
      </tbody></table></div>
    </main>
  );
}
