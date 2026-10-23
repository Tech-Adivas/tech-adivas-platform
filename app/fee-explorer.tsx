'use client';
import {useEffect, useState} from 'react';
import {WhatsAppCta} from './whatsapp-cta';
import {LeadForm} from './lead-form';
import {track} from './track';
import {durationLabel} from '@/lib/taxonomy';
import {modesFor, batchesFor, feeView, startLabel, modeText, quotationContext, paymentView, planViews, offersFor, offerView, validityText, NO_MODE_TEXT, IN_QUOTATION, type OpenBatch} from '@/lib/fee-explorer';
import type {PublicCommercial} from '@/lib/commercial-public';
import {OfferCard} from './offer-card';

export type FeeCourse = {id: string; title: string; weeks: number};

/**
 * Fee explorer (owner brief 39). Course, then learning mode (only modes of real open batches), then batch (only real open batches).
 * Shows the published fee or "Request Fee Details". Payment methods, instalment plans, extra charges, modes and offers appear only when management entered them and a second person approved them
 * (lib/commercial-public.ts); a total appears only when the fee and every extra charge are set. Asking on WhatsApp or for a written quotation is optional.
 */
export function FeeExplorer({courses, fees, batches, commercial, id = 'fee-explorer'}: {courses: FeeCourse[]; fees: Record<string, number>; batches: OpenBatch[]; commercial?: PublicCommercial; id?: string}) {
  const cm: PublicCommercial = commercial ?? {methods: [], plans: [], terms: {}, offers: []};
  const [courseId, setCourseId] = useState(''), [mode, setMode] = useState(''), [batchId, setBatchId] = useState(''), [quote, setQuote] = useState(false), [planId, setPlanId] = useState(''), [offerId, setOfferId] = useState('');
  useEffect(() => { const c = new URLSearchParams(location.search).get('course'); if (c && courses.some(x => x.id === c)) setCourseId(c); }, [courses]);
  const course = courses.find(c => c.id === courseId);
  const modes = course ? modesFor(batches, course.id, cm.terms[course.id]) : [];
  const list = course ? batchesFor(batches, course.id, mode) : [];
  const batch = list.find(b => b.id === batchId);
  const fee = feeView(course ? fees[course.id] : undefined, course ? cm.terms[course.id] : undefined);
  const pay = paymentView(cm.methods), plans = course ? planViews(cm.plans, course.id, fees[course.id]) : [], offers = course ? offersFor(cm.offers, course.id) : [];
  const plan = plans.find(p => p.id === planId), offer = offers.find(o => o.id === offerId);
  const pick = (v: string) => { if (!courseId && v) track('fee_explorer_start'); setCourseId(v); setMode(''); setBatchId(''); setQuote(false); setPlanId(''); setOfferId(''); };
  return (
    <section id={id} className="fx sh-sec sh-alt" aria-labelledby={id + '-h'}>
      <div className="container sh-wrap">
        <p className="sh-eyebrow">Fees</p>
        <h2 id={id + '-h'}>Clear Fees. Confident Decisions. No Surprises.</h2>
        <p className="fx-sub">Know What You&apos;ll Learn. Know What You&apos;ll Pay.</p>
        <p className="cx-lead">Explore your course, training duration, practical learning components and available batches. Our team will provide a clear fee breakdown, applicable charges and payment options before enrolment.</p>
        <div className="row g-4 fx-row">
          <div className="col-12 col-lg-5">
            <form className="fx-form" onSubmit={e => e.preventDefault()} aria-label="Choose your course">
              <label className="fx-field"><span>Course</span>
                <select value={courseId} onChange={e => pick(e.target.value)}>
                  <option value="">Choose a course</option>
                  {courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select></label>
              {course && (modes.length ? <label className="fx-field"><span>Learning mode</span>
                <select value={mode} onChange={e => { setMode(e.target.value); setBatchId(''); }}>
                  <option value="">Not sure yet</option>
                  {modes.map(m => <option key={m} value={m}>{modeText(m)}</option>)}
                </select></label> : <p className="fx-note">{NO_MODE_TEXT}</p>)}
              {course && list.length > 0 && <label className="fx-field"><span>Batch</span>
                <select value={batchId} onChange={e => setBatchId(e.target.value)}>
                  <option value="">Any open batch</option>
                  {list.map(b => <option key={b.id} value={b.id}>{modeText(b.mode)}. {startLabel(b.startsOn)}</option>)}
                </select></label>}
              {course && plans.length > 0 && <label className="fx-field"><span>Instalment plan (optional)</span>
                <select value={planId} onChange={e => setPlanId(e.target.value)}>
                  <option value="">No plan chosen</option>
                  {plans.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select></label>}
              {course && offers.length > 0 && <label className="fx-field"><span>Offer (optional)</span>
                <select value={offerId} onChange={e => setOfferId(e.target.value)}>
                  <option value="">No offer chosen</option>
                  {offers.map(o => <option key={o.id} value={o.id}>{o.title}</option>)}
                </select></label>}
              {course && <div className="fx-field"><span>Payment preference</span><p className="fx-note">{pay.text}</p>
                {pay.listed && <ul className="fx-list">{pay.items.map(m => <li key={m.id}><strong>{m.label}</strong>{m.instructions ? '. ' + m.instructions : ''}</li>)}</ul>}</div>}
            </form>
          </div>
          <div className="col-12 col-lg-7">
            <div className="fx-out" aria-live="polite">
              {!course && <p className="fx-hint">Choose a course to see its published fee, what is charged separately and the batches open now.</p>}
              {course && <>
                <h3>{course.title.split(' - ')[0]}</h3>
                <p className="fx-meta">{durationLabel(course.weeks)}{mode ? ' · ' + modeText(mode) : ''}{batch ? ' · ' + startLabel(batch.startsOn) : ''}</p>
                <p className="fx-fee" data-fee={fee.hasFee ? 'yes' : 'no'}>{fee.hasFee ? fee.amount : 'No fee is published for this course yet.'}</p>
                {fee.note && <p className="fx-note">{fee.note}</p>}
                <dl className="fx-rows">{fee.rows.map(r => <div key={r.label}><dt>{r.label}</dt><dd>{r.value}</dd></div>)}</dl>
                {fee.totalShown ? <p className="fx-note" data-total="yes"><strong>Total payable: {fee.rows[fee.rows.length - 1].value}.</strong> {fee.gstLine}.</p>
                  : <p className="fx-note" data-total="no">The total payable is {IN_QUOTATION.toLowerCase()}. We do not guess it here. {fee.gstLine}.</p>}
                {plans.length > 0 && <div className="fx-plans" data-plans="yes"><h4>Instalment plans</h4>{plans.map(p => <div key={p.id} className="fx-plan"><p><strong>{p.name}</strong>. {p.count}.</p>
                  {p.schedule && <p>Schedule: {p.schedule}</p>}{p.downPayment && <p>Down payment: {p.downPayment}</p>}{p.charges && <p>Charges: {p.charges}</p>}
                  <p>{p.payableText}</p>{p.validTo ? <p className="fx-note">{validityText(null, p.validTo)}</p> : null}</div>)}</div>}
                {offers.length > 0 && <div className="fx-offers">{offers.map(o => <OfferCard key={o.id} offer={offerView(o)} />)}</div>}
                <div className="fx-actions">
                  {fee.hasFee
                    ? <WhatsAppCta kind="fee" course={course.title} mode={mode ? modeText(mode) : undefined} plan={plan?.name} offer={offer?.title} label="Get Complete Fee Details on WhatsApp" />
                    : <button type="button" className="sh-btn red" data-ev="fee_enquiry_click" onClick={() => setQuote(true)} aria-expanded={quote}>Request Fee Details</button>}
                  {fee.hasFee && <button type="button" className="sh-btn" data-ev="fee_enquiry_click" aria-expanded={quote} onClick={() => setQuote(q => !q)}>Request a written quotation</button>}
                  <a className="sh-btn" href="/school/courses" data-ev="explore_courses_click">Explore Courses</a>
                </div>
                {quote && <div className="fx-quote"><LeadForm key={course.id} courseId={course.id} courseTitle={course.title.split(' - ')[0]} entry="fee-explorer" requestType="fee_request" heading="Request a written quotation" context={quotationContext(mode, batch, {plan: plan?.name, offer: offer?.title})} compact feeShown={fee.hasFee} privacyHref="/school/privacy" org="ADIVAS" site="school" /></div>}
              </>}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
