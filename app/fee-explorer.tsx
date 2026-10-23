'use client';
import {useEffect, useState} from 'react';
import {WhatsAppCta} from './whatsapp-cta';
import {LeadForm} from './lead-form';
import {track} from './track';
import {durationLabel} from '@/lib/taxonomy';
import {modesFor, batchesFor, feeView, startLabel, modeText, quotationContext, NO_MODE_TEXT, PAYMENT_TEXT, IN_QUOTATION, type OpenBatch} from '@/lib/fee-explorer';

export type FeeCourse = {id: string; title: string; weeks: number};

/**
 * Fee explorer (owner brief 39). Course, then learning mode (only modes of real open batches), then batch (only real open batches).
 * Shows the published fee or "Request Fee Details"; never a total, never a payment-method list. Asking on WhatsApp or for a written quotation is optional.
 */
export function FeeExplorer({courses, fees, batches, id = 'fee-explorer'}: {courses: FeeCourse[]; fees: Record<string, number>; batches: OpenBatch[]; id?: string}) {
  const [courseId, setCourseId] = useState(''), [mode, setMode] = useState(''), [batchId, setBatchId] = useState(''), [quote, setQuote] = useState(false);
  useEffect(() => { const c = new URLSearchParams(location.search).get('course'); if (c && courses.some(x => x.id === c)) setCourseId(c); }, [courses]);
  const course = courses.find(c => c.id === courseId);
  const modes = course ? modesFor(batches, course.id) : [];
  const list = course ? batchesFor(batches, course.id, mode) : [];
  const batch = list.find(b => b.id === batchId);
  const fee = feeView(course ? fees[course.id] : undefined);
  const pick = (v: string) => { if (!courseId && v) track('fee_explorer_start'); setCourseId(v); setMode(''); setBatchId(''); setQuote(false); };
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
              {course && <div className="fx-field"><span>Payment preference</span><p className="fx-note">{PAYMENT_TEXT}</p></div>}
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
                <p className="fx-note">The total payable is {IN_QUOTATION.toLowerCase()}. We do not guess it here.</p>
                <div className="fx-actions">
                  {fee.hasFee
                    ? <WhatsAppCta kind="fee" course={course.title} mode={mode ? modeText(mode) : undefined} label="Get Complete Fee Details on WhatsApp" />
                    : <button type="button" className="sh-btn red" data-ev="fee_enquiry_click" onClick={() => setQuote(true)} aria-expanded={quote}>Request Fee Details</button>}
                  {fee.hasFee && <button type="button" className="sh-btn" data-ev="fee_enquiry_click" aria-expanded={quote} onClick={() => setQuote(q => !q)}>Request a written quotation</button>}
                  <a className="sh-btn" href="/school/courses" data-ev="explore_courses_click">Explore Courses</a>
                </div>
                {quote && <div className="fx-quote"><LeadForm key={course.id} courseId={course.id} courseTitle={course.title.split(' - ')[0]} entry="fee-explorer" requestType="fee_request" heading="Request a written quotation" context={quotationContext(mode, batch)} compact feeShown={fee.hasFee} privacyHref="/school/privacy" org="ADIVAS" site="school" /></div>}
              </>}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
