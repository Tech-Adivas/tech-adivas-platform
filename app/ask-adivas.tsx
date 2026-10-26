'use client';
import {useEffect, useRef, useState} from 'react';
import {FEE_NOTE} from '@/lib/fee-format';
import {ArrowRight, ArrowUpRight, Check, Copy, MessageCircle, Phone, Sparkles, X as Cross} from 'lucide-react';

/* "Ask ADIVAS": two tools in one box. 1) Ask a question about joining: answered by an AI assistant from this website's own facts only (lib/ask.ts).
   2) Check a job advert: paste an advert and see which of its skills our courses teach and which they do not (lib/xray.ts). */

type Source = {title: string; href: string};
type Answer = {mode: 'ai' | 'facts' | 'handoff' | 'refused'; answer: string; sources: Source[]; handoff: boolean; note?: string};
type Match = {skill: string; taught: {courseId: string; courseTitle: string; unit: string; week?: number}[]};
type Xray = {recognised: number; covered: number; matches: Match[]; notTaught: string[]; route: {courseId: string; courseTitle: string; duration: string; fee: string | null; covers: string[]}[]; batches: {courseTitle: string; courseId: string; startsOn: number; seatsLeft: number; mode: string}[]; summary: string; share: string};

const SAMPLES = ['Who can join ADIVAS?', 'What does the fee include?', 'When does the next batch start?', 'Do you give a certificate?', 'Is there Tamil support?', 'Where is the institute?'];
const PHONE = '+917904490016', WA = '917904490016';
const day = (ms: number) => new Date(ms).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric'});

async function post(body: unknown) {
  const res = await fetch('/api/ask', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(body)});
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof j.error === 'string' ? j.error : 'Something went wrong. Please try again, or call us.');
  return j;
}

function Handoff({topic}: {topic: string}) {
  return <p className="ak-hand">
    <a href={'tel:' + PHONE}><Phone size={15} aria-hidden="true" /> Call us</a>
    <a href={'https://wa.me/' + WA + '?text=' + encodeURIComponent('Hello ADIVAS, I have a question about joining.')} target="_blank" rel="noopener"><MessageCircle size={15} aria-hidden="true" /> WhatsApp</a>
    <a href={'/school/contact?interest=' + encodeURIComponent(topic)}>Request a callback <ArrowRight size={14} aria-hidden="true" /></a>
  </p>;
}

export function AskAdivas() {
  const [tab, setTab] = useState<'ask' | 'xray'>('ask');
  const [q, setQ] = useState(''), [ad, setAd] = useState('');
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const [ans, setAns] = useState<Answer | null>(null), [x, setX] = useState<Xray | null>(null), [copied, setCopied] = useState(false);
  const live = useRef<HTMLDivElement>(null);
  // A question handed over from the home page guide (/school/help?q=...) only fills the box: nothing is sent until the person presses Ask. Control characters are dropped and the length is capped.
  useEffect(() => { try { const v = new URLSearchParams(location.search).get('q'); if (v) setQ(v.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300)); } catch { /* no prefill */ } }, []);

  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(''); try { await fn(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); setTimeout(() => live.current?.scrollIntoView({block: 'nearest', behavior: 'smooth'}), 50); } };
  const ask = (text: string) => { const t = text.trim(); if (!t || busy) return; setQ(t); setX(null); return run(async () => setAns(await post({mode: 'ask', q: t, lang: /[஀-௿]/.test(t) ? 'ta' : 'en'}))); };
  const check = () => { if (ad.trim().length < 25 || busy) { setErr('Paste the job advert, or at least its requirements and skills.'); return; } setAns(null); return run(async () => setX(await post({mode: 'xray', text: ad}))); };
  const copy = async (t: string) => { try { await navigator.clipboard.writeText(t); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setErr('Copy did not work here. Select the summary text and copy it.'); } };

  return (
    <div className="gz-ask ak">
      <div className="ak-tabs" role="tablist" aria-label="Ask ADIVAS">
        <button type="button" role="tab" id="ak-t1" aria-selected={tab === 'ask'} aria-controls="ak-p1" onClick={() => { setTab('ask'); setErr(''); }}><Sparkles size={15} aria-hidden="true" /> Ask a question</button>
        <button type="button" role="tab" id="ak-t2" aria-selected={tab === 'xray'} aria-controls="ak-p2" onClick={() => { setTab('xray'); setErr(''); }}>Check a job advert</button>
      </div>

      {tab === 'ask' && <div role="tabpanel" id="ak-p1" aria-labelledby="ak-t1">
        <form className="sf sf-action" onSubmit={e => { e.preventDefault(); ask(q); }} role="search" aria-label="Ask ADIVAS a question">
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Ask about joining, fees, batches, certificates…" aria-label="Your question" maxLength={300} autoComplete="off" />
          <button className="sh-btn red" type="submit" disabled={busy}>{busy ? 'Thinking…' : 'Ask'} <ArrowRight size={16} aria-hidden="true" /></button>
        </form>
        <ul className="gz-chips" aria-label="Example questions">{SAMPLES.map(s => <li key={s}><button type="button" onClick={() => ask(s)}>{s}</button></li>)}</ul>
      </div>}

      {tab === 'xray' && <div role="tabpanel" id="ak-p2" aria-labelledby="ak-t2">
        <label className="ak-ad"><span>Paste a job advert (from Naukri, Indeed, LinkedIn or a notice)</span>
          <textarea value={ad} onChange={e => setAd(e.target.value)} rows={5} maxLength={6000} placeholder="Paste the requirements section, for example: Junior Data Analyst. Must know Python, SQL, Power BI, MS Excel…" /></label>
        <div className="ak-row"><button className="sh-btn red" type="button" onClick={check} disabled={busy}>{busy ? 'Checking…' : 'Check this advert'} <ArrowRight size={16} aria-hidden="true" /></button>
          {ad && <button type="button" className="ak-link" onClick={() => { setAd(''); setX(null); }}>Clear</button>}</div>
        <p className="ak-note">Your advert is matched against a fixed skill list. It is not sent to an AI and is not stored.</p>
      </div>}

      <div ref={live} aria-live="polite">
        {err && <p className="ak-err" role="alert">{err}</p>}

        {ans && tab === 'ask' && <div className="ak-card">
          {ans.note && <p className="ak-note">{ans.note}</p>}
          {ans.answer.split('\n\n').map((p, i) => <p key={i} className="ak-answer">{p}</p>)}
          {ans.sources.length > 0 && <p className="ak-src">Read more: {ans.sources.map((s, i) => <span key={s.href}>{i ? ' · ' : ''}<a href={s.href}>{s.title}</a></span>)}</p>}
          {(ans.handoff || ans.mode === 'handoff') ? <Handoff topic="Question from Ask ADIVAS" /> : null}
        </div>}

        {x && tab === 'xray' && <div className="ak-card">
          <p className="ak-answer">{x.summary}</p>
          {x.recognised > 0 && <>
            <div className="ak-bar" role="img" aria-label={`ADIVAS teaches ${x.covered} of ${x.recognised} skills named in this advert`}><i style={{width: Math.round(100 * x.covered / x.recognised) + '%'}} /></div>
            <ul className="ak-skills">{x.matches.map(m => <li key={m.skill} className={m.taught.length ? 'yes' : 'no'}>
              {m.taught.length ? <Check size={15} aria-hidden="true" /> : <Cross size={15} aria-hidden="true" />}
              <span><b>{m.skill}</b>{m.taught.length ? <> taught in <a href={'/school/courses/' + m.taught[0].courseId}>{m.taught[0].courseTitle}</a>{m.taught[0].week ? `, week ${m.taught[0].week}` : ''}</> : ' is not taught at ADIVAS'}</span></li>)}</ul>
            {x.route.length > 0 && <div className="ak-route"><p className="ak-k">Best-matching courses</p>
              <ol>{x.route.map(r => <li key={r.courseId}><a href={'/school/courses/' + r.courseId}><strong>{r.courseTitle}</strong><span>{r.duration}{r.fee ? ` · ${r.fee}` : ''} · adds {r.covers.join(', ')}</span></a></li>)}</ol>
              <p className="ak-note">You may not need all of these: the first is the closest match, and a counsellor can pick your starting point. {FEE_NOTE}</p></div>}
            {x.batches.length > 0 && <p className="ak-note">Open batches: {x.batches.map(b => `${b.courseTitle}, starts ${day(b.startsOn)} (${b.seatsLeft} seat${b.seatsLeft === 1 ? '' : 's'} left)`).join('; ')}</p>}
            <div className="ak-row">
              <a className="ak-pill" target="_blank" rel="noopener" href={'https://wa.me/?text=' + encodeURIComponent(x.share)}><MessageCircle size={15} aria-hidden="true" /> Share with family</a>
              <button type="button" className="ak-pill" onClick={() => copy(x.share)}>{copied ? <><Check size={15} aria-hidden="true" /> Copied</> : <><Copy size={15} aria-hidden="true" /> Copy summary</>}</button>
              <a className="ak-pill" href={'/school/contact?interest=' + encodeURIComponent('Job advert check')}>Talk to a counsellor <ArrowUpRight size={14} aria-hidden="true" /></a>
            </div></>}
          {x.recognised === 0 && <Handoff topic="Job advert check" />}
        </div>}
      </div>
      <p className="ak-fine">Do not type phone numbers or personal details here. A counsellor can take them from you directly.</p>
    </div>
  );
}
