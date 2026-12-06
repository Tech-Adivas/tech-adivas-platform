'use client';
import {useState} from 'react';
import {QuestionInput} from './question-input';
import {durationLabel} from '@/lib/taxonomy';
import * as V from '@tech-adivas-tass/platform-kit/lib/validate';
import './styles/ui.css';

type Subj = {id: string; label: string; goal: string};
const levels = [{id: 'school', label: 'School student (Classes 6–12)', tier: 'school'}, {id: 'college', label: 'College student or graduate', tier: 'college'}, {id: 'working', label: 'Working professional', tier: 'professional'}];
type Lang = 'en' | 'ta';
type Step = 'start' | 'quiz' | 'ready' | 'unlock' | 'roadmap';
const post = async (url: string, body: unknown) => {
  const r = await fetch(url, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Something went wrong. Please try again.');
  return j;
};

/**
 * Email-only slice of the diagnostic funnel: purpose notice, the existing stateless challenge, a "ready" screen with no score,
 * then an email code and sign-up that unlock the roadmap. Marks and percentages are never shown.
 * The browser holds only its own answers until the server accepts the code; the roadmap is graded and returned by /api/diagnostic.
 */
export function DiagnosticFunnel({subjects, unavailable = {}}: {subjects: Subj[]; unavailable?: Record<string, string[]>}) {
  const off = (lv: string, id: string) => (unavailable[lv] ?? []).includes(id);   // areas with too few questions at that level
  const [step, setStep] = useState<Step>('start');
  const [level, setLevel] = useState(''), [subject, setSubject] = useState(''), [understood, setUnderstood] = useState(false);
  const [ch, setCh] = useState<any>(null), [i, setI] = useState(0), [answers, setAnswers] = useState<Record<string, any>>({});
  const [result, setResult] = useState<any>(null);
  const [f, setF] = useState({first: '', last: '', phone: '', email: '', organisation: '', place: '', consent: false, website: ''}), [code, setCode] = useState(''), [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [lang, setLang] = useState<Lang>('en');
  const set = (k: keyof typeof f, v: string | boolean) => setF(x => ({...x, [k]: v}));
  const tier = levels.find(l => l.id === level)?.tier ?? '';
  const run = async (fn: () => Promise<void>) => { setBusy(true); setError(''); try { await fn(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } };

  const begin = () => run(async () => {
    if (!level || !subject) throw new Error('Choose your level and one area first.');
    if (!understood) throw new Error('Please tick the box to confirm you have read the purpose notice.');
    const r = await fetch(`/api/challenge?tier=${tier}&subject=${subject}`), j = await r.json();
    if (!r.ok) throw new Error(j.error || 'Could not start. Please try again.');
    setCh(j); setI(0); setAnswers({}); setStep('quiz');
  });
  const finish = () => setStep('ready');   // nothing is graded or sent yet: the server grades only when the email code is presented
  const checkDetails = () => {
    const c = V.check({first: V.name(f.first, 'First name'), last: V.name(f.last, 'Last name'), phone: V.mobile(f.phone), email: V.email(f.email, {required: true}),
      organisation: level === 'working' && !f.organisation.trim() ? {ok: true as const, value: ''} : V.placeName(f.organisation, level === 'school' ? 'School name' : level === 'college' ? 'College name' : 'Company or organisation', 150), place: V.placeName(f.place, 'Place')});
    if (!c.ok) throw new Error(Object.values(c.errors)[0] as string);
    if (!f.consent) throw new Error('Please agree so we can prepare your roadmap and contact you.');
  };
  const sendCode = () => run(async () => { checkDetails(); await post('/api/verify', {action: 'send-email', email: f.email.trim()}); setSent(true); });
  const unlock = () => run(async () => {
    checkDetails();
    setResult(await post('/api/diagnostic', {...f, email: f.email.trim(), code, ticket: ch.ticket, answers, audience: level, subject}));   // the server checks the code, saves the sign-up, grades, and returns the roadmap only
    setStep('roadmap');
  });

  if (step === 'roadmap' && result) {
    const rm = result.roadmap;
    return <div className="ui-df">
      <h2>Your starting roadmap</h2>
      <p>A snapshot of this one session, not a judgement about your future. It shows where to begin and what to practise first.</p>
      {!!result.strengths.length && <><h3>You showed these skills</h3><ul>{result.strengths.map((x: string) => <li key={x}>{x}</li>)}</ul></>}
      {!!result.toDevelop.length && <><h3>Worth practising first</h3><ul>{result.toDevelop.map((x: string) => <li key={x}>{x}</li>)}</ul></>}
      {rm.startAt && <p><strong>Start here:</strong> {rm.startAt.title} ({rm.startAt.level}). {rm.startAt.why}</p>}
      <h3>Suggested pathway</h3>
      <ol>{rm.path.map((p: any) => <li key={p.id}>{p.title} · {p.level} · {durationLabel(p.weeks)}</li>)}</ol>
      {!!rm.firstWeeks.length && <><h3>Your first weeks</h3><ul>{rm.firstWeeks.map((w: any) => <li key={w.week}><strong>Week {w.week}: {w.title}.</strong> {w.lab}</li>)}</ul></>}
      <div className="ui-res"><small>Saturday Technical Debugging Clinic · Anna Nagar, Madurai</small><strong>Bring a bug. Leave with a method.</strong>
        <a className="ui-btn" href="/school/contact?interest=Saturday%20Technical%20Debugging%20Clinic">Request a clinic seat</a>
        <span className="ui-alt">A counsellor confirms your date by email. This roadmap is a learning aid, not a career prediction.</span></div>
    </div>;
  }

  if (step === 'unlock' || step === 'ready') return <div className="ui-df">
    <h2>Your roadmap is ready</h2>
    <p>We prepared a personal starting plan from your answers. Verify your email to unlock it. We do not show a score.</p>
    {step === 'ready' && <button className="ui-btn" onClick={() => setStep('unlock')}>Verify and unlock</button>}
    {step === 'unlock' && <form className="ui-form" onSubmit={e => { e.preventDefault(); void (sent ? unlock() : sendCode()); }}>
      {level === 'school' && <p className="ui-hint">Under 18? A parent or guardian should fill this form with their own email and mobile number.</p>}
      <label>First name<input value={f.first} onChange={e => set('first', e.target.value)} autoComplete="given-name" maxLength={60} /></label>
      <label>Last name<input value={f.last} onChange={e => set('last', e.target.value)} autoComplete="family-name" maxLength={60} /></label>
      <label>Mobile number<input type="tel" inputMode="numeric" value={f.phone} onChange={e => set('phone', e.target.value)} autoComplete="tel" maxLength={20} /></label>
      <label>Email<input type="email" value={f.email} onChange={e => set('email', e.target.value)} autoComplete="email" maxLength={254} disabled={sent} /></label>
      <label>{level === 'school' ? 'School name' : level === 'college' ? 'College name' : 'Company or organisation (optional)'}<input value={f.organisation} onChange={e => set('organisation', e.target.value)} maxLength={150} /></label>
      <label>Place<input value={f.place} onChange={e => set('place', e.target.value)} maxLength={100} /></label>
      <div className="ui-hp" aria-hidden="true" inert><input tabIndex={-1} autoComplete="off" value={f.website} onChange={e => set('website', e.target.value)} /></div>
      <label className="ui-check"><input type="checkbox" checked={f.consent} onChange={e => set('consent', e.target.checked)} /><span>I agree that ADIVAS may use these details to prepare my roadmap and contact me about admission. <a href="/school/privacy">Privacy notice</a></span></label>
      {sent && <label>6-digit code from your email<input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e => setCode(e.target.value)} /></label>}
      {error && <p className="ui-err" role="alert">{error}</p>}
      <button className="ui-btn" disabled={busy}>{busy ? 'Please wait…' : sent ? 'Unlock my roadmap' : 'Email me a code'}</button>
      <small className="ui-hint">Your mobile number is format-checked only; it is not yet verified.</small>
    </form>}
  </div>;

  if (step === 'quiz' && ch) {
    const q = ch.questions[i], last = i === ch.questions.length - 1;
    return <div className="ui-df">
      {level === 'school' && <div className="ui-lang" role="group" aria-label="Language"><button aria-pressed={lang === 'en'} onClick={() => setLang('en')}>English</button><button lang="ta" aria-pressed={lang === 'ta'} onClick={() => setLang('ta')}>தமிழ்</button></div>}
      <p className="ui-eyebrow" aria-live="polite">Question {i + 1} of {ch.questions.length} · {q.skill}</p>
      <QuestionInput key={q.id} q={q} lang={level === 'school' ? lang : 'en'} value={answers[q.id]} onChange={v => setAnswers(a => ({...a, [q.id]: v}))} />
      {error && <p className="ui-err" role="alert">{error}</p>}
      <p className="ui-actions">{i > 0 && <button className="ui-btn ui-btn--ghost" onClick={() => setI(i - 1)}>Back</button>}{last ? <button className="ui-btn" disabled={busy} onClick={() => void finish()}>{busy ? 'Preparing…' : 'Finish'}</button> : <button className="ui-btn" onClick={() => setI(i + 1)}>Next</button>}</p>
    </div>;
  }

  return <div className="ui-df">
    <h2>See how you think before you pay for anything.</h2>
    <p>Fifteen practical questions at your level, at your own pace. After you verify your email you receive a personalised starting roadmap and can request a seat at a Saturday Debugging Clinic.</p>
    <h3>I am a…</h3>
    <div className="ui-opts" role="radiogroup" aria-label="Level">{levels.map(l => <button key={l.id} role="radio" aria-checked={level === l.id} onClick={() => { setLevel(l.id); if (off(l.id, subject)) setSubject(''); }}>{l.label}</button>)}</div>
    <h3>I am curious about…</h3>
    <div className="ui-opts" role="radiogroup" aria-label="Area">{subjects.map(s => <button key={s.id} role="radio" aria-checked={subject === s.id} disabled={off(level, s.id)} title={off(level, s.id) ? 'No questions at this level for this area yet' : undefined} onClick={() => setSubject(s.id)}>{s.label}</button>)}</div>
    {level && subjects.some(s => off(level, s.id)) && <p className="ui-hint">Areas shown in grey have no questions at your level yet.</p>}
    <label className="ui-check"><input type="checkbox" checked={understood} onChange={e => setUnderstood(e.target.checked)} /><span><strong>Purpose notice.</strong> Your answers are used only to prepare your roadmap and are not stored. We save your contact details only if you choose to unlock the roadmap. <a href="/school/privacy">Privacy notice</a></span></label>
    {error && <p className="ui-err" role="alert">{error}</p>}
    <button className="ui-btn" disabled={busy} onClick={() => void begin()}>{busy ? 'Loading…' : 'Start the diagnostic'}</button>
  </div>;
}
