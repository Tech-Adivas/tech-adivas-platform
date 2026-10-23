'use client';
import {useState} from 'react';
import {QuestionInput} from './question-input';
import type {Lang} from './diagram';
import {durationLabel} from '@/lib/taxonomy';
import * as V from '@/lib/validate';
import {track} from './track';
import {FieldError, aria, serverFields} from './fields';

const tiers = [{id: 'school', label: 'School student (Classes 6–12)'}, {id: 'college', label: 'College student or graduate'}, {id: 'professional', label: 'Working professional'}];
const ui = {
  en: {title: 'Try a Skill Challenge', intro: 'Fifteen practical questions at your level, including diagram questions, at your own pace. Start straight away, or sign up first to have your result and suggested courses emailed and a counsellor follow up. Either way your result is shown here, with an explanation of how you did and a roadmap you can follow. Your answers are not stored.', topup: 'Some subjects have fewer ready-made questions, so a few may come from closely related areas at your level to complete the fifteen.', who: 'I am a…', what: 'I am curious about…', start: 'Sign up and start', quick: 'Start without signing up', quickNote: 'Choose your level and subject above, then start. Your result is shown on this page only.', q: 'Question', next: 'Next', back: 'Back', finish: 'See my result', result: 'Your result', measured: 'What we measured', strengths: 'You showed these skills', develop: 'Worth practising next', explain: 'How each question works', roadmap: 'Your learning roadmap', first: 'Start here', path: 'Suggested pathway', weeks: 'weeks', firstWeeks: 'What your first weeks look like', prereq: 'Before you start', copy: 'Copy my roadmap', copied: 'Copied', again: 'Try another challenge', talk: 'Talk to a counsellor (optional)', talkSub: 'Only if you want to. Your roadmap works without it.', noDevelop: 'Nothing to revisit from this set.', alt: 'Same level, other options', loading: 'Loading…', fail: 'Something went wrong. Please try again.', score: 'You answered', of: 'of', ok: 'fully correct'},
  ta: {title: 'திறன் சவாலை முயலுங்கள்', intro: 'உங்கள் நிலைக்கு ஏற்ற பதினைந்து நடைமுறைக் கேள்விகள், படக் கேள்விகளும் உண்டு, உங்கள் வேகத்தில். நேரடியாகத் தொடங்கலாம்; அல்லது முடிவை மின்னஞ்சலில் பெற முதலில் பதிவு செய்யலாம். முடிவு இங்கு காட்டப்படும். உங்கள் பதில்கள் சேமிக்கப்படாது.', topup: 'சில துறைகளில் தயாரான கேள்விகள் குறைவு; பதினைந்தை நிறைவு செய்ய உங்கள் நிலையில் நெருங்கிய துறைகளிலிருந்தும் சில கேள்விகள் வரலாம்.', who: 'நான் ஒரு…', what: 'எனக்கு ஆர்வம் உள்ள துறை…', start: 'பதிவு செய்து தொடங்கு', quick: 'பதிவு செய்யாமல் தொடங்கு', quickNote: 'மேலே உங்கள் நிலையையும் துறையையும் தேர்ந்தெடுத்துத் தொடங்குங்கள். முடிவு இந்தப் பக்கத்தில் மட்டும் காட்டப்படும்.', q: 'கேள்வி', next: 'அடுத்து', back: 'பின்', finish: 'என் முடிவைப் பார்', result: 'உங்கள் முடிவு', measured: 'நாங்கள் அளந்தது', strengths: 'நீங்கள் காட்டிய திறன்கள்', develop: 'அடுத்து பயிற்சி செய்யத் தகுந்தவை', explain: 'ஒவ்வொரு கேள்வியும் எப்படி', roadmap: 'உங்கள் கற்றல் வழிகாட்டி', first: 'இங்கிருந்து தொடங்குங்கள்', path: 'பரிந்துரைக்கப்படும் பாதை', weeks: 'வாரங்கள்', firstWeeks: 'முதல் வாரங்கள் எப்படி இருக்கும்', prereq: 'தொடங்கும் முன்', copy: 'என் வழிகாட்டியை நகலெடு', copied: 'நகலெடுக்கப்பட்டது', again: 'மற்றொரு சவாலை முயல்க', talk: 'ஆலோசகருடன் பேசுங்கள் (விருப்பம்)', talkSub: 'நீங்கள் விரும்பினால் மட்டும். இது இல்லாமலும் உங்கள் வழிகாட்டி செயல்படும்.', noDevelop: 'இந்தத் தொகுப்பில் மீண்டும் பார்க்க எதுவும் இல்லை.', alt: 'அதே நிலையில் பிற விருப்பங்கள்', loading: 'ஏற்றுகிறது…', fail: 'ஏதோ தவறு நடந்தது. மீண்டும் முயலுங்கள்.', score: 'நீங்கள் பதிலளித்தது', of: 'இல்', ok: 'முழுமையாகச் சரி'},
};

export function ChallengeClient({subjects, schoolUnavailable = [], unavailable = {}}: {subjects: {id: string; label: string; goal: string}[]; schoolUnavailable?: string[]; unavailable?: Record<string, string[]>}) {
  const offFor = (aud: string, id: string) => aud === 'school' ? schoolUnavailable.includes(id) : (unavailable[aud] ?? []).includes(id);   // subjects with too few questions at that level
  const [wantLang, setLang] = useState<Lang>('en');
  const [subject, setSubject] = useState(''), [audience, setAudience] = useState(''), [reg, setReg] = useState('');
  const [f, setF] = useState({first: '', last: '', phone: '', email: '', organisation: '', place: '', comments: '', consent: false, website: ''}), [errs, setErrs] = useState<Record<string, string>>({});
  const set = (k: keyof typeof f, v: string | boolean) => { setF(x => ({...x, [k]: v})); setErrs(e => (e[k] ? Object.fromEntries(Object.entries(e).filter(([n]) => n !== k)) : e)); };
  const tier = audience === 'working' ? 'professional' : audience;
  const lang: Lang = tier === 'school' ? wantLang : 'en', T = ui[lang];   // Tamil is offered to school students only
  const [ch, setCh] = useState<any>(null), [i, setI] = useState(0), [answers, setAnswers] = useState<Record<string, any>>({});
  const [result, setResult] = useState<any>(null), [busy, setBusy] = useState(false), [error, setError] = useState(''), [copied, setCopied] = useState(false);

  async function start(e?: React.FormEvent) {
    e?.preventDefault();
    const org = audience === 'school' ? 'School name' : audience === 'college' ? 'College name' : 'Company or organisation';
    const c = V.check({first: V.name(f.first, 'First name'), last: V.name(f.last, 'Last name'), phone: V.mobile(f.phone), email: V.email(f.email, {required: true}),
      organisation: audience === 'working' && !f.organisation.trim() ? {ok: true as const, value: ''} : V.placeName(f.organisation, org, 150), place: V.placeName(f.place, 'Place'),
      comments: f.comments.trim() ? V.paragraph(f.comments, 1, 800, 'Comments') : {ok: true as const, value: ''}});
    const found: Record<string, string> = c.ok ? {} : {...c.errors};
    if (!audience) found.audience = 'Choose whether you are a school student, a college student or a working professional.';
    if (!subject) found.subject = 'Pick one area you are curious about.';
    if (!f.consent) found.consent = 'Please agree so we can contact you and email your result.';
    if (Object.keys(found).length) { setErrs(found); setError(`Please check ${Object.keys(found).length === 1 ? 'the highlighted field' : 'the ' + Object.keys(found).length + ' highlighted fields'} above.`); return; }
    setErrs({}); setBusy(true); setError('');
    try {
      const rr = await fetch('/api/challenge', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'register', first: f.first, last: f.last, phone: f.phone, email: f.email.trim(), audience, organisation: f.organisation, place: f.place, comments: f.comments, consent: f.consent, subject, website: f.website})});
      const rj = await rr.json(); if (!rr.ok) { const fe = serverFields(rj); if (Object.keys(fe).length) setErrs(fe); throw new Error(Object.keys(fe).length ? '' : rj.error || T.fail); }
      setReg(rj.token); track('challenge_start', subject);
      const r = await fetch(`/api/challenge?tier=${rj.tier}&subject=${subject}`); const j = await r.json(); if (!r.ok) throw new Error(j.error); setCh(j); setI(0); setAnswers({}); setResult(null);
    }
    catch (e) { setError((e as Error).message || T.fail); } finally { setBusy(false); }
  }
  /** No sign-up: the challenge itself never needed one. The result is shown on the page and nothing is emailed or stored. */
  async function quickStart() {
    const found: Record<string, string> = {};
    if (!audience) found.audience = 'Choose whether you are a school student, a college student or a working professional.';
    if (!subject) found.subject = 'Pick one area you are curious about.';
    if (Object.keys(found).length) { setErrs(found); setError(T.quickNote); return; }
    setErrs({}); setBusy(true); setError(''); setReg('');
    try { const r = await fetch(`/api/challenge?tier=${tier}&subject=${subject}`); const j = await r.json(); if (!r.ok) throw new Error(j.error); setCh(j); setI(0); setAnswers({}); setResult(null); track('challenge_start', subject); }
    catch (e) { setError((e as Error).message || T.fail); } finally { setBusy(false); }
  }
  async function finish() {
    setBusy(true); setError('');
    try { const r = await fetch('/api/challenge', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({ticket: ch.ticket, answers, reg})}); const j = await r.json(); if (!r.ok) throw new Error(j.error); setResult(j); track('challenge_done', ch?.subject || subject); }
    catch (e) { setError((e as Error).message || T.fail); } finally { setBusy(false); }
  }
  const langBar = tier !== 'school' ? null : <div className="pl-lang" role="group" aria-label="Language" style={{marginBottom: 16}}><button className={lang === 'en' ? 'on' : ''} aria-pressed={lang === 'en'} onClick={() => setLang('en')}>English</button><button lang="ta" className={lang === 'ta' ? 'on' : ''} aria-pressed={lang === 'ta'} onClick={() => setLang('ta')}>தமிழ்</button></div>;
  const summaryText = () => result ? [`ADIVAS learning roadmap`, result.roadmap.summary, `Start: ${result.roadmap.startAt?.title} (${result.roadmap.startAt?.level})`, ...result.roadmap.path.map((p: any) => `${p.step}. ${p.title} (${p.level}, ${durationLabel(p.weeks)})`), `Practise first: ${result.toDevelop.join('; ') || '-'}`, 'Source: adivas Skill Challenge (a learning aid, not a career prediction)'].join('\n') : '';

  if (result) {
    const rm = result.roadmap;
    return (
      <div className="cc" lang={lang === 'ta' ? 'ta' : 'en'}>
        {langBar}<h1>{T.result}</h1>
        <p className="cc-draft" role="status"><strong>{T.score} {result.review.filter((r: any) => r.correct).length} {T.of} {result.review.length} {T.ok}</strong> · {result.percent}%</p>
        <section className="cc-sec"><h2>{T.measured}</h2><p>{rm.summary}</p>
          <h3>{T.strengths}</h3>{result.strengths.length ? <ul className="cc-outcomes">{result.strengths.map((x: string) => <li key={x}>{x}</li>)}</ul> : <p>—</p>}
          <h3>{T.develop}</h3>{result.toDevelop.length ? <ul className="cc-outcomes">{result.toDevelop.map((x: string) => <li key={x}>{x}</li>)}</ul> : <p>{T.noDevelop}</p>}
          <details className="cc-mod"><summary>{T.explain}</summary>{result.review.map((r: any) => <article key={r.id} className="cc-week"><h3>{r.skill} {r.correct ? '✓' : '✗'}</h3><p>{r.explanation[lang]}</p></article>)}</details>
        </section>
        <section className="cc-sec" aria-labelledby="rm-h"><h2 id="rm-h">{T.roadmap}</h2>
          {rm.startAt && <p><strong>{T.first}:</strong> <a href={'/school/courses/' + rm.startAt.id}>{rm.startAt.title}</a> ({rm.startAt.level}). {rm.startAt.why}</p>}
          <h3>{T.path}</h3><ol className="trail">{rm.path.map((p: any) => <li key={p.id}><span className="trail-dot" aria-hidden="true">{p.step}</span><div><h3><a href={'/school/courses/' + p.id}>{p.title}</a></h3><p>{p.level} · {durationLabel(p.weeks)}</p>{!!p.alternatives.length && <p className="cc-note">{T.alt}: {p.alternatives.map((a: any, k: number) => <span key={a.id}>{k ? ', ' : ''}<a href={'/school/courses/' + a.id}>{a.title}</a></span>)}</p>}</div></li>)}</ol>
          {!!rm.firstWeeks.length && <><h3>{T.firstWeeks}</h3><ul>{rm.firstWeeks.map((w: any) => <li key={w.week}><strong>Week {w.week}: {w.title}.</strong> {w.lab}</li>)}</ul></>}
          {!!rm.prerequisites.length && <><h3>{T.prereq}</h3><ul>{rm.prerequisites.map((x: string) => <li key={x}>{x}</li>)}</ul></>}
          {rm.notes.map((n: string) => <p key={n} className="cc-note">{n}</p>)}
          <p><button className="pl-btn" onClick={async () => { await navigator.clipboard?.writeText(summaryText()); setCopied(true); }}>{copied ? T.copied : T.copy}</button> <button className="pl-btn" style={{background: '#fff', color: '#1f2024', border: '1px solid #cfcbc7'}} onClick={() => { setResult(null); setCh(null); setCopied(false); }}>{T.again}</button></p>
        </section>
        <section className="cc-sec"><p className="cc-draft" role="status">{result.emailed ? <>We emailed your result and suggested courses to <strong>{f.email.trim()}</strong>. Check your spam folder if it does not arrive in a few minutes.</> : <>We could not email your result just now, but everything is on this page. A counsellor may still contact you at the number you gave.</>}</p><p><a className="pl-btn" href="/school/contact?interest=Career%20guidance">{T.talk}</a></p></section>
      </div>
    );
  }

  if (ch) {
    const q = ch.questions[i], last = i === ch.questions.length - 1;
    return (
      <div className="cc" lang={lang === 'ta' ? 'ta' : 'en'}>
        {langBar}<div className="cg-progress" role="progressbar" aria-valuemin={0} aria-valuemax={ch.questions.length} aria-valuenow={i + 1} aria-label={`${T.q} ${i + 1} / ${ch.questions.length}`}><span style={{width: ((i + 1) / ch.questions.length) * 100 + '%'}} /></div>
        {i === 0 && ch.borrowed > 0 && <p className="cc-note">{T.topup}</p>}
        <p className="cx-eyebrow" aria-live="polite">{T.q} {i + 1} / {ch.questions.length} · {q.skill}</p>
        <QuestionInput key={q.id} q={q} lang={lang} value={answers[q.id]} onChange={v => setAnswers(a => ({...a, [q.id]: v}))} />
        {error && <p className="st-msg err" role="alert">{error}</p>}
        <p style={{marginTop: 16}}>{i > 0 && <button className="pl-btn" style={{background: '#fff', color: '#1f2024', border: '1px solid #cfcbc7'}} onClick={() => setI(i - 1)}>{T.back}</button>} {last ? <button className="pl-btn" disabled={busy} onClick={() => void finish()}>{T.finish}</button> : <button className="pl-btn" onClick={() => setI(i + 1)}>{T.next}</button>}</p>
      </div>
    );
  }

  const isTa = lang === 'ta', orgLabel = audience === 'school' ? (isTa ? 'பள்ளியின் பெயர்' : 'School name') : audience === 'college' ? (isTa ? 'கல்லூரியின் பெயர்' : 'College name') : (isTa ? 'நிறுவனம் அல்லது அமைப்பு (விருப்பம்)' : 'Company or organisation (optional)');
  const L = isTa ? {first: 'முதல் பெயர்', last: 'கடைசிப் பெயர்', phone: 'கைப்பேசி எண்', email: 'மின்னஞ்சல்', place: 'ஊர் அல்லது நகரம்', comments: 'கருத்துகள் (விருப்பம்)', about: 'உங்களைப் பற்றி', choose: 'தேர்வு செய்க', school: 'பள்ளி மாணவர்', college: 'கல்லூரி மாணவர் அல்லது பட்டதாரி', working: 'பணிபுரிபவர்', consent: 'ADIVAS என்னைத் தொடர்புகொள்ளவும், என் முடிவை இந்த மின்னஞ்சலுக்கு அனுப்பவும் சம்மதிக்கிறேன். 18 வயதுக்குட்பட்டவர்கள் பெற்றோர் அல்லது பாதுகாவலர் மூலம் நிரப்பவும்.'}
    : {first: 'First name', last: 'Last name', phone: 'Mobile number', email: 'Email', place: 'Place (town or city)', comments: 'Comments (optional)', about: 'About you', choose: 'Choose…', school: 'School student (Classes 6–12)', college: 'College student or graduate', working: 'Working professional', consent: 'I agree that ADIVAS may contact me and email my result to this address. Students under 18 should ask a parent or guardian to fill this form.'};
  return (
    <div className="cc cs-page" lang={lang === 'ta' ? 'ta' : 'en'}>
      {langBar}<h1>{T.title}</h1><p className="cs-lede">{T.intro}</p>
      <form className="cs-form" onSubmit={e => void start(e)} noValidate aria-label={T.title}>
        <h2>{L.about}</h2>
        <div className="cs-grid">
          <label>{L.first}<input name="first" autoComplete="given-name" maxLength={60} value={f.first} onChange={e => set('first', e.target.value)} {...aria('cs-e-first', errs.first)} /><FieldError id="cs-e-first" error={errs.first} /></label>
          <label>{L.last}<input name="last" autoComplete="family-name" maxLength={60} value={f.last} onChange={e => set('last', e.target.value)} {...aria('cs-e-last', errs.last)} /><FieldError id="cs-e-last" error={errs.last} /></label>
          <label>{L.phone}<input name="phone" type="tel" inputMode="numeric" autoComplete="tel" placeholder="10-digit number" maxLength={20} value={f.phone} onChange={e => set('phone', e.target.value)} {...aria('cs-e-phone', errs.phone)} /><FieldError id="cs-e-phone" error={errs.phone} /></label>
          <label>{L.email}<input name="email" type="email" autoComplete="email" placeholder="you@example.com" maxLength={254} value={f.email} onChange={e => set('email', e.target.value)} {...aria('cs-e-email', errs.email)} /><FieldError id="cs-e-email" error={errs.email} /></label>
          <label>{T.who}<select name="audience" value={audience} onChange={e => { setAudience(e.target.value); if (offFor(e.target.value, subject)) setSubject(''); setErrs(x => { const {audience: _a, organisation: _o, ...rest} = x; return rest; }); }} {...aria('cs-e-audience', errs.audience)}><option value="" disabled>{L.choose}</option><option value="college">{L.college}</option><option value="working">{L.working}</option><option value="school">{L.school}</option></select><FieldError id="cs-e-audience" error={errs.audience} /></label>
          {audience && <label>{orgLabel}<input name="organisation" autoComplete="organization" maxLength={150} value={f.organisation} onChange={e => set('organisation', e.target.value)} {...aria('cs-e-org', errs.organisation)} /><FieldError id="cs-e-org" error={errs.organisation} /></label>}
          <label>{L.place}<input name="place" autoComplete="address-level2" maxLength={100} value={f.place} onChange={e => set('place', e.target.value)} {...aria('cs-e-place', errs.place)} /><FieldError id="cs-e-place" error={errs.place} /></label>
          <label className="cs-wide">{L.comments}<textarea name="comments" rows={3} maxLength={800} value={f.comments} onChange={e => set('comments', e.target.value)} {...aria('cs-e-comments', errs.comments)} /><FieldError id="cs-e-comments" error={errs.comments} /></label>
        </div>
        <h2>{T.what}</h2>
        <div className="pf-opts" role="radiogroup" aria-label={T.what}>{subjects.map(s => { const off = offFor(audience, s.id); return <button type="button" key={s.id} role="radio" aria-checked={subject === s.id} aria-disabled={off || undefined} disabled={off} title={off ? (audience === 'school' ? 'No school-level programme in this area yet' : 'No challenge at this level for this area yet') : undefined} className={(subject === s.id ? 'on' : '') + (off ? ' off' : '')} onClick={() => { setSubject(s.id); setErrs(e => { const {subject: _s, ...rest} = e; return rest; }); }}>{s.label}</button>; })}</div>
        {audience === 'school' && schoolUnavailable.length > 0 && <p className="cc-note">{isTa ? 'சில துறைகளுக்கு இன்னும் பள்ளி நிலைத் திட்டம் இல்லை; அவை இங்கே முடக்கப்பட்டுள்ளன.' : 'Areas shown in grey have no school-level programme yet, so there is no school-level challenge for them.'}</p>}
        <FieldError id="cs-e-subject" error={errs.subject} />
        <div className="cs-hp" aria-hidden="true" inert><input name="website" tabIndex={-1} autoComplete="off" value={f.website} onChange={e => set('website', e.target.value)} /></div>
        <label className="cs-consent"><input type="checkbox" checked={f.consent} onChange={e => set('consent', e.target.checked)} {...aria('cs-e-consent', errs.consent)} /><span>{L.consent} <a href="/school/privacy">Privacy notice</a></span></label>
        <FieldError id="cs-e-consent" error={errs.consent} />
        {error && <p className="st-msg err" role="alert">{error}</p>}
        <p className="cs-go"><button className="pl-btn" disabled={busy}>{busy ? T.loading : T.start}</button> <button type="button" className="pl-btn sec" disabled={busy} onClick={() => void quickStart()}>{T.quick}</button></p>
      </form>
    </div>
  );
}
