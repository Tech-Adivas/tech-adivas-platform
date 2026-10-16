'use client';
import {useEffect, useState} from 'react';
import {FileText, Plus, Printer, Save, Trash2} from 'lucide-react';
import {Gate, fmtDate, useLoad} from '@/app/portal-kit';
import {Card, Chip, PageHeader} from '@/app/ds';
import {FieldError, aria, serverFields} from '@/app/fields';

type Data = {headline: string; summary: string; education: {school: string; qualification: string; period: string}[]; experience: {title: string; where: string; period: string; text: string}[]; skills: string[]; languages: string[]; links: {label: string; url: string}[]};
const LIM = {education: 4, experience: 5, skills: 25, languages: 6, links: 3};
const empty = (): Data => ({headline: '', summary: '', education: [], experience: [], skills: [], languages: [], links: []});

export default function ResumePage() {
  const {data: d, state, error} = useLoad<any>('/api/learn?op=resume');
  const [r, setR] = useState<Data>(empty()), [errs, setErrs] = useState<Record<string, string>>({}), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null), [busy, setBusy] = useState(false);
  const [skillText, setSkillText] = useState(''), [langText, setLangText] = useState(''), [showPhone, setShowPhone] = useState(true), [showEmail, setShowEmail] = useState(true), [dirty, setDirty] = useState(false);
  useEffect(() => { if (d) { setR({...empty(), ...d.data}); setSkillText((d.data.skills || []).join(', ')); setLangText((d.data.languages || []).join(', ')); } }, [d]);
  useEffect(() => { const warn = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } }; window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn); }, [dirty]);
  const set = (patch: Partial<Data>) => { setR(x => ({...x, ...patch})); setDirty(true); setMsg(null); };
  const words = (t: string) => t.split(/[,\n]/).map(x => x.trim()).filter(Boolean);
  const payload = (): Data => ({...r, skills: words(skillText), languages: words(langText)});

  async function save() {
    setBusy(true); setMsg(null); setErrs({});
    try {
      const res = await fetch('/api/learn', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'save-resume', resume: payload()})}), j = await res.json().catch(() => ({}));
      if (!res.ok) { setErrs(serverFields(j)); throw new Error(j.error || 'Please check the highlighted fields.'); }
      setDirty(false); setMsg({t: 'ok', m: 'Saved.'});
    } catch (e) { setMsg({t: 'err', m: (e as Error).message}); } finally { setBusy(false); }
  }

  const E = (k: string) => errs[k];
  const live = payload();
  return (
    <main id="main" className="st ds-page rs-page">
      <PageHeader eyebrow="Grow" title="Resume builder" subtitle="Write the parts only you can write. What ADIVAS can vouch for is added automatically and cannot be edited." actions={<><button type="button" className="ds-btn" onClick={() => window.print()}><Printer size={16} aria-hidden="true" /> Print or save as PDF</button><button type="button" className="ds-btn primary" onClick={() => void save()} disabled={busy}><Save size={16} aria-hidden="true" /> {busy ? 'Saving…' : 'Save'}</button></>} />
      {msg && <p className={'st-msg ' + msg.t} role={msg.t === 'err' ? 'alert' : 'status'}>{msg.m}</p>}
      <Gate state={state} error={error}>{d && (
        <div className="rs-grid">
          <div className="rs-edit">
            <Card title="About you">
              <label>Headline<input value={r.headline} maxLength={90} placeholder="For example: Computer basics graduate looking for an office assistant role" onChange={e => set({headline: e.target.value})} {...aria('rs-headline', E('headline'))} /></label><FieldError id="rs-headline" error={E('headline')} />
              <label>Summary<textarea rows={4} maxLength={600} value={r.summary} placeholder="Two or three sentences about what you can do and what you are looking for." onChange={e => set({summary: e.target.value})} {...aria('rs-summary', E('summary'))} /></label><FieldError id="rs-summary" error={E('summary')} />
              <fieldset className="rs-show"><legend>Contact details on the resume</legend>
                <label className="rs-check"><input type="checkbox" checked={showEmail} onChange={e => setShowEmail(e.target.checked)} /> Email ({d.profile.email})</label>
                <label className="rs-check"><input type="checkbox" checked={showPhone} onChange={e => setShowPhone(e.target.checked)} /> Phone ({d.profile.phone || 'not set'})</label>
                <small>Your name and place come from your ADIVAS profile. Share only what you are comfortable sending to an employer.</small>
              </fieldset>
            </Card>

            <Card title="Education" action={r.education.length < LIM.education ? <button type="button" className="ds-btn" onClick={() => set({education: [...r.education, {school: '', qualification: '', period: ''}]})}><Plus size={15} aria-hidden="true" /> Add</button> : null}>
              {!r.education.length && <p className="rs-hint">School, college or other study.</p>}
              {r.education.map((x, n) => <div key={n} className="rs-row">
                <label>School or college<input value={x.school} maxLength={100} onChange={e => set({education: r.education.map((y, i) => i === n ? {...y, school: e.target.value} : y)})} {...aria(`rs-e${n}s`, E(`education.${n}.school`))} /></label><FieldError id={`rs-e${n}s`} error={E(`education.${n}.school`)} />
                <div className="rs-two"><label>Qualification<input value={x.qualification} maxLength={100} onChange={e => set({education: r.education.map((y, i) => i === n ? {...y, qualification: e.target.value} : y)})} /></label>
                  <label>Years<input value={x.period} maxLength={30} placeholder="2022 to 2025" onChange={e => set({education: r.education.map((y, i) => i === n ? {...y, period: e.target.value} : y)})} /></label></div>
                <button type="button" className="ds-linkbtn" onClick={() => set({education: r.education.filter((_, i) => i !== n)})}><Trash2 size={13} aria-hidden="true" /> Remove</button>
              </div>)}
            </Card>

            <Card title="Projects and experience" action={r.experience.length < LIM.experience ? <button type="button" className="ds-btn" onClick={() => set({experience: [...r.experience, {title: '', where: '', period: '', text: ''}]})}><Plus size={15} aria-hidden="true" /> Add</button> : null}>
              {!r.experience.length && <p className="rs-hint">Class projects, internships, part-time work, volunteering.</p>}
              {r.experience.map((x, n) => <div key={n} className="rs-row">
                <label>Title<input value={x.title} maxLength={100} onChange={e => set({experience: r.experience.map((y, i) => i === n ? {...y, title: e.target.value} : y)})} {...aria(`rs-x${n}t`, E(`experience.${n}.title`))} /></label><FieldError id={`rs-x${n}t`} error={E(`experience.${n}.title`)} />
                <div className="rs-two"><label>Where<input value={x.where} maxLength={100} onChange={e => set({experience: r.experience.map((y, i) => i === n ? {...y, where: e.target.value} : y)})} /></label>
                  <label>When<input value={x.period} maxLength={30} placeholder="Jun to Aug 2025" onChange={e => set({experience: r.experience.map((y, i) => i === n ? {...y, period: e.target.value} : y)})} /></label></div>
                <label>What you did<textarea rows={3} maxLength={400} value={x.text} onChange={e => set({experience: r.experience.map((y, i) => i === n ? {...y, text: e.target.value} : y)})} {...aria(`rs-x${n}x`, E(`experience.${n}.text`))} /></label><FieldError id={`rs-x${n}x`} error={E(`experience.${n}.text`)} />
                <button type="button" className="ds-linkbtn" onClick={() => set({experience: r.experience.filter((_, i) => i !== n)})}><Trash2 size={13} aria-hidden="true" /> Remove</button>
              </div>)}
            </Card>

            <Card title="Skills, languages and links">
              <label>Skills (separate with commas)<textarea rows={2} value={skillText} placeholder="Typing, email, Excel basics" onChange={e => { setSkillText(e.target.value); setDirty(true); }} {...aria('rs-skills', Object.keys(errs).find(k => k.startsWith('skills')) ? errs[Object.keys(errs).find(k => k.startsWith('skills'))!] : undefined)} /></label>
              <FieldError id="rs-skills" error={Object.keys(errs).find(k => k.startsWith('skills')) ? errs[Object.keys(errs).find(k => k.startsWith('skills'))!] : undefined} />
              <small>Up to {LIM.skills}. Skills that ADIVAS has verified are listed separately and automatically.</small>
              <label>Languages<input value={langText} placeholder="Tamil, English" onChange={e => { setLangText(e.target.value); setDirty(true); }} /></label>
              {r.links.map((l, n) => <div key={n} className="rs-two">
                <label>Link name<input value={l.label} maxLength={30} placeholder="GitHub" onChange={e => set({links: r.links.map((y, i) => i === n ? {...y, label: e.target.value} : y)})} {...aria(`rs-l${n}a`, E(`links.${n}.label`))} /><FieldError id={`rs-l${n}a`} error={E(`links.${n}.label`)} /></label>
                <label>Address<input value={l.url} maxLength={500} placeholder="https://" onChange={e => set({links: r.links.map((y, i) => i === n ? {...y, url: e.target.value} : y)})} {...aria(`rs-l${n}b`, E(`links.${n}.url`))} /><FieldError id={`rs-l${n}b`} error={E(`links.${n}.url`)} /></label>
                <button type="button" className="ds-linkbtn" onClick={() => set({links: r.links.filter((_, i) => i !== n)})}><Trash2 size={13} aria-hidden="true" /> Remove link</button>
              </div>)}
              {r.links.length < LIM.links && <button type="button" className="ds-btn" onClick={() => set({links: [...r.links, {label: '', url: ''}]})}><Plus size={15} aria-hidden="true" /> Add a link</button>}
            </Card>
          </div>

          <div className="rs-preview" aria-label="Resume preview">
            <article className="rs-sheet">
              <header><h2>{d.profile.name}</h2>{live.headline && <p className="rs-headline">{live.headline}</p>}
                <p className="rs-contact">{[showEmail && d.profile.email, showPhone && d.profile.phone, d.profile.place].filter(Boolean).join('  ·  ')}</p></header>
              {live.summary && <section><h3>Summary</h3><p>{live.summary}</p></section>}
              {!!d.certificates.length || !!d.vouched.length || !!d.competencies.length ? <section className="rs-verified"><h3>Verified by ADIVAS</h3>
                {d.certificates.map((c: any) => <p key={c.code}><strong>{c.course}</strong>, certificate issued {fmtDate(c.issued)}. Verify at <span className="rs-url">/verify/{c.code}</span></p>)}
                {d.vouched.map((v: any) => <div key={v.course}><p className="rs-sub">Skills shown through work a trainer accepted: {v.course}</p><ul>{v.skills.map((s: string) => <li key={s}>{s}</li>)}</ul></div>)}
                {!!d.competencies.length && <div><p className="rs-sub">Practical competencies verified by a trainer</p><ul>{d.competencies.map((c: any) => <li key={c.competency + c.course}>{c.competency} <small>({c.course})</small></li>)}</ul></div>}
                <p className="rs-note">ADIVAS School of Future Technologies records; trainer-reviewed work, not an external qualification.</p></section> : null}
              {!!d.learning.length && <section><h3>Currently learning</h3><ul>{d.learning.map((l: any) => <li key={l.course}>{l.course}</li>)}</ul></section>}
              {!!live.education.some(e => e.school) && <section><h3>Education</h3>{live.education.filter(e => e.school).map((e, n) => <div key={n} className="rs-item"><p><strong>{e.school}</strong>{e.period && <span>{e.period}</span>}</p>{e.qualification && <p>{e.qualification}</p>}</div>)}</section>}
              {!!live.experience.some(e => e.title) && <section><h3>Projects and experience</h3>{live.experience.filter(e => e.title).map((e, n) => <div key={n} className="rs-item"><p><strong>{e.title}</strong>{e.period && <span>{e.period}</span>}</p>{e.where && <p>{e.where}</p>}{e.text && <p>{e.text}</p>}</div>)}</section>}
              {!!words(skillText).length && <section><h3>Skills</h3><p>{words(skillText).join(' · ')}</p></section>}
              {!!words(langText).length && <section><h3>Languages</h3><p>{words(langText).join(' · ')}</p></section>}
              {!!live.links.some(l => l.label && l.url) && <section><h3>Links</h3>{live.links.filter(l => l.label && l.url).map((l, n) => <p key={n}>{l.label}: <span className="rs-url">{l.url}</span></p>)}</section>}
            </article>
            <p className="rs-meta"><FileText size={14} aria-hidden="true" /> {d.updated ? <>Last saved {fmtDate(d.updated)}.</> : 'Not saved yet.'} {dirty ? <Chip tone="warn">Unsaved changes</Chip> : null}</p>
          </div>
        </div>)}</Gate>
    </main>
  );
}
