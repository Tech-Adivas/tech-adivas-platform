'use client';
import {useEffect, useMemo, useRef, useState} from 'react';
import {durationLabel} from '@/lib/taxonomy';
import {ArrowRight, ArrowUpRight, Check, ChevronLeft, Lock, RotateCcw} from 'lucide-react';
import {LeadForm} from './lead-form';
import {audiences, optionsFor, questionsFor, score, sections, textOf, total, type Answers, type Audience, type Choice, type Likert, type Question} from '@/lib/career-guidance';

type Lang = 'en' | 'ta';
const UI = {
  en: {pick: 'Who is this for?', start: 'Start', next: 'Continue', back: 'Back', see: 'See my suggestions', again: 'Start again', answered: 'answered', step: 'Step', of: 'of', scale: ['Not like me', 'A little', 'Somewhat', 'Mostly', 'Very much like me'], needAll: 'Please answer every question on this page to continue.',
    privacy: 'Your answers stay in this browser. Nothing is sent to us unless you choose to talk to a counsellor.', time: 'About 5 minutes · 15 questions', lead: 'Answer honestly. There are no right or wrong answers.',
    resultTitle: 'Where to start', resultLead: 'These are starting points that match what you told us. They are suggestions, not a decision or a prediction.', strong: 'What stood out', programmes: 'Programmes to look at first', fits: 'Fits your weekly time', stretch: 'May need more time each week', hrs: 'hrs a week', weeks: 'weeks',
    none: 'No single area stood out yet, and that is a normal result. A short conversation with a counsellor is the best next step, and you can also look at Beginner programmes below.', talk: 'Talk to a counsellor', ask: 'Ask a counsellor to review my suggestions', askHead: 'A counsellor will review these suggestions with you', askNote: 'Optional. If you share your details, we send a counsellor a short summary of these suggestions (not your individual answers) so the conversation starts in the right place.', browse: 'Browse all programmes', saved: 'Your earlier answers were restored.', clear: 'Clear', note: 'Guidance only. Fees, batch dates and entry requirements are confirmed by a counsellor.'},
  ta: {pick: 'இது யாருக்காக?', start: 'தொடங்கு', next: 'தொடர்க', back: 'பின்', see: 'என் பரிந்துரைகளைக் காண்க', again: 'மீண்டும் தொடங்கு', answered: 'பதிலளிக்கப்பட்டது', step: 'படி', of: '/', scale: ['எனக்குப் பொருந்தாது', 'சிறிதளவு', 'ஓரளவு', 'பெரும்பாலும்', 'மிகவும் பொருந்தும்'], needAll: 'தொடர இந்தப் பக்கத்தின் எல்லாக் கேள்விகளுக்கும் பதிலளிக்கவும்.',
    privacy: 'உங்கள் பதில்கள் இந்த உலாவியிலேயே இருக்கும். ஆலோசகருடன் பேச நீங்கள் தேர்ந்தெடுத்தால் மட்டுமே எங்களுக்கு அனுப்பப்படும்.', time: 'சுமார் 5 நிமிடங்கள் · 15 கேள்விகள்', lead: 'நேர்மையாகப் பதிலளியுங்கள். சரி, தவறு என்று எதுவும் இல்லை.',
    resultTitle: 'எங்கிருந்து தொடங்குவது', resultLead: 'நீங்கள் சொன்னவற்றுடன் பொருந்தும் தொடக்கப் புள்ளிகள் இவை. இவை பரிந்துரைகள் மட்டுமே; முடிவு அல்ல, முன்கணிப்பும் அல்ல.', strong: 'உங்களுக்கு முக்கியமாகத் தெரிந்தவை', programmes: 'முதலில் பார்க்க வேண்டிய படிப்புகள்', fits: 'உங்கள் வாராந்திர நேரத்திற்குப் பொருந்தும்', stretch: 'வாரம்தோறும் கூடுதல் நேரம் தேவைப்படலாம்', hrs: 'மணி / வாரம்', weeks: 'வாரங்கள்',
    none: 'இன்னும் எந்தத் துறையும் தனியாகத் தெரியவில்லை; இது இயல்பான முடிவு. ஆலோசகருடன் சிறு உரையாடல் சிறந்த அடுத்த படி. கீழே உள்ள அடிப்படைப் படிப்புகளையும் பார்க்கலாம்.', talk: 'ஆலோசகருடன் பேசுங்கள்', ask: 'என் பரிந்துரைகளை ஆலோசகர் பார்வையிட வேண்டும்', askHead: 'ஆலோசகர் இந்தப் பரிந்துரைகளை உங்களுடன் பரிசீலிப்பார்', askNote: 'விருப்பத்திற்குரியது. உங்கள் விவரங்களைப் பகிர்ந்தால், இந்தப் பரிந்துரைகளின் சுருக்கத்தை (உங்கள் தனிப்பட்ட பதில்களை அல்ல) ஆலோசகருக்கு அனுப்புவோம்.', browse: 'அனைத்துப் படிப்புகளையும் காண்க', saved: 'உங்கள் முந்தைய பதில்கள் மீட்கப்பட்டன.', clear: 'அழி', note: 'வழிகாட்டுதல் மட்டுமே. கட்டணம், தொகுதி தேதிகள், சேர்க்கைத் தேவைகளை ஆலோசகர் உறுதிப்படுத்துவார்.'},
} as const;
const KEY = 'adivas-career-guidance-v1';
const store = {get: (): any => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } }, set: (v: unknown) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} }, clear: () => { try { localStorage.removeItem(KEY); } catch {} }};

export function CareerGuidance() {
  const [wantLang, setLang] = useState<Lang>('en'), [aud, setAud] = useState<Audience | null>(null), [ans, setAns] = useState<Answers>({}), [step, setStep] = useState(0), [done, setDone] = useState(false), [warn, setWarn] = useState(false), [restored, setRestored] = useState(false);
  const lang: Lang = aud === 'school' ? wantLang : 'en';   // Tamil is offered to school students only
  const top = useRef<HTMLDivElement>(null);
  const t = UI[lang];
  useEffect(() => {
    const sp = new URLSearchParams(location.search).get('audience'), saved = store.get();
    if (saved?.aud && ['school', 'college', 'professional'].includes(saved.aud)) { setAud(saved.aud); setAns(saved.ans || {}); setStep(Math.min(2, saved.step || 0)); setLang(saved.lang === 'ta' ? 'ta' : 'en'); if (Object.keys(saved.ans || {}).length) setRestored(true); }
    else if (sp && ['school', 'college', 'professional'].includes(sp)) setAud(sp as Audience);
  }, []);
  useEffect(() => { if (aud) store.set({aud, ans, step, lang}); }, [aud, ans, step, lang]);
  const go = (n: number) => { setStep(n); setWarn(false); top.current?.scrollIntoView({behavior: 'smooth', block: 'start'}); };
  const count = useMemo(() => (aud ? questionsFor(aud).filter(q => ans[q.id] !== undefined).length : 0), [aud, ans]);
  const result = useMemo(() => (aud && done ? score(aud, ans) : null), [aud, ans, done]);
  const restart = () => { store.clear(); setAud(null); setAns({}); setStep(0); setDone(false); setRestored(false); };
  const sec = sections[step];
  const pageDone = !!aud && sec.items.every(q => ans[q.id] !== undefined);

  const Switch = aud !== 'school' ? null : <div className="cg-lang" role="group" aria-label="Language"><button aria-pressed={lang === 'en'} onClick={() => setLang('en')}>English</button><button aria-pressed={lang === 'ta'} onClick={() => setLang('ta')} lang="ta">தமிழ்</button></div>;

  if (!aud) return (
    <div className="cg-card" ref={top}>
      <div className="cg-card-top"><h2>{t.pick}</h2>{Switch}</div>
      <div className="cg-aud">{audiences.map(x => <button key={x.id} onClick={() => setAud(x.id)}><strong lang={lang}>{x[lang]}</strong><span lang={lang}>{x.blurb[lang]}</span><ArrowRight size={18} aria-hidden="true" /></button>)}</div>
      <p className="cg-meta"><Lock size={15} aria-hidden="true" /> {t.privacy}</p><p className="cg-meta">{t.time}</p>
    </div>);

  if (result) return (
    <div className="cg-card cg-result" ref={top}>
      <div className="cg-card-top"><div><p className="cg-eyebrow">{audiences.find(x => x.id === aud)![lang]}</p><h2>{t.resultTitle}</h2></div>{Switch}</div>
      <p className="cg-lead">{t.resultLead}</p>
      {result.unclear && <p className="cg-callout">{t.none}</p>}
      {result.top.map((x, i) => (
        <section key={x.subject} className="cg-area" aria-label={x.label}>
          <div className="cg-area-head"><span className="cg-rank">{i + 1}</span><div><h3>{x.label}</h3><div className="cg-bar" role="img" aria-label={`${t.strong}: ${x.percent}%`}><span style={{width: x.percent + '%'}} /></div></div></div>
          <ul className="cg-picks">{x.picks.map(p => <li key={p.id}><a href={'/school/courses/' + p.id}><strong>{p.title}</strong><span>{p.level} · {durationLabel(p.weeks)} · ~{p.hoursPerWeek} {t.hrs}</span><em className={p.fitsTime ? 'ok' : ''}>{p.fitsTime ? <><Check size={14} aria-hidden="true" /> {t.fits}</> : t.stretch}</em></a></li>)}</ul>
        </section>))}
      {result.unclear && <p><a className="cg-btn alt" href="/school/courses?level=beginner">{t.browse} <ArrowUpRight size={17} aria-hidden="true" /></a></p>}
      <details className="cg-ask"><summary>{t.ask}</summary><p className="cg-meta">{t.askNote}</p>
        <LeadForm entry="career-guidance" verify requestType="counselling" heading={t.askHead} courseId={result.top[0]?.picks[0]?.id} courseTitle={result.top[0]?.picks[0]?.title}
          context={`Career guidance (${aud}). Top areas: ${result.top.map(x => `${x.label} ${x.percent}%`).join('; ') || 'no clear area'}. Suggested: ${result.top.flatMap(x => x.picks.map(p => p.title)).slice(0, 3).join('; ') || 'none'}.`} /></details>
      <div className="cg-actions"><a className="cg-btn" href="/school/contact?interest=Career%20guidance">{t.talk} <ArrowUpRight size={17} aria-hidden="true" /></a><a className="cg-btn alt" href="/school/courses">{t.browse}</a><button className="cg-link" onClick={restart}><RotateCcw size={15} aria-hidden="true" /> {t.again}</button></div>
      <p className="cg-meta">{t.note}</p>
    </div>);

  const isLast = step === sections.length - 1, tot = total(aud);
  return (
    <div className="cg-card" ref={top}>
      <div className="cg-card-top"><div><p className="cg-eyebrow">{audiences.find(x => x.id === aud)![lang]} · {t.step} {step + 1} {t.of} {sections.length}</p><h2 lang={lang}>{sec[lang]}</h2></div>{Switch}</div>
      <div className="cg-progress" role="progressbar" aria-valuemin={0} aria-valuemax={tot} aria-valuenow={count} aria-label={`${count} ${t.of} ${tot} ${t.answered}`}><span style={{width: (count / tot) * 100 + '%'}} /></div>
      <p className="cg-meta">{count} {t.of} {tot} {t.answered}{restored && count > 0 && step === 0 ? ` · ${t.saved}` : ''}</p>
      {step === 0 && <p className="cg-lead">{t.lead}</p>}
      {step < 2 && <p className="cg-meta" lang={lang}>1 = {t.scale[0]} · 5 = {t.scale[4]}</p>}
      <ol className="cg-qs">
        {sec.items.map((q: Question, i) => q.kind === 'context'
          ? <li key={q.id} className={warn && ans[q.id] === undefined ? 'miss' : ''}><fieldset><legend lang={lang}>{textOf(q, aud, lang)}</legend>
              <div className="cg-opts">{optionsFor(q as Choice, aud).map(o => <label key={o.id} className={ans[q.id] === o.id ? 'on' : ''}><input type="radio" name={q.id} checked={ans[q.id] === o.id} onChange={() => setAns({...ans, [q.id]: o.id})} /><span lang={lang}>{textOf(o, aud, lang)}</span></label>)}</div></fieldset></li>
          : <li key={q.id} className={warn && ans[q.id] === undefined ? 'miss' : ''}><fieldset><legend lang={lang}>{textOf(q, aud, lang)}</legend>
              <div className="cg-scale">{[1, 2, 3, 4, 5].map(v => <label key={v} className={ans[q.id] === v ? 'on' : ''}><input type="radio" name={q.id} checked={ans[q.id] === v} onChange={() => setAns({...ans, [q.id]: v})} /><span><b>{v}</b><small lang={lang}>{t.scale[v - 1]}</small></span></label>)}</div></fieldset></li>)}
      </ol>
      {warn && !pageDone && <p className="cg-warn" role="alert">{t.needAll}</p>}
      <div className="cg-actions">
        {step > 0 ? <button className="cg-btn alt" onClick={() => go(step - 1)}><ChevronLeft size={17} aria-hidden="true" /> {t.back}</button> : <button className="cg-link" onClick={restart}>{t.back}</button>}
        {isLast ? <button className="cg-btn" onClick={() => pageDone ? (setDone(true), top.current?.scrollIntoView({behavior: 'smooth', block: 'start'})) : setWarn(true)}>{t.see} <ArrowRight size={17} aria-hidden="true" /></button>
          : <button className="cg-btn" onClick={() => pageDone ? go(step + 1) : setWarn(true)}>{t.next} <ArrowRight size={17} aria-hidden="true" /></button>}
      </div>
    </div>);
}
