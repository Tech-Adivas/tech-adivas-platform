'use client';
import Link from 'next/link';
import {useMemo, useState} from 'react';
import {checkOverlay, briefFromCourse, importFile, modulesToCsv, overlayFromCourse, weeksToCsv} from '@/lib/curriculum-overlay';

type Mode = 'form' | 'upload' | 'download';
const lines = (v: unknown) => (Array.isArray(v) ? v.join('\n') : '');
const toLines = (s: string) => s.split('\n').map(x => x.trim()).filter(Boolean);
const stripUnit = (u: string) => u.replace(/^Unit [\d.]+:\s*/, '');

function save(name: string, text: string, type: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type})); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/**
 * Curriculum tools of the content studio: enter or change the syllabus, weekly plan, labs and portfolio project in a form, upload them from a file
 * (curriculum text as JSON, or weekly-plan and syllabus spreadsheets as CSV), or download a ready-to-edit copy. Everything goes into the open draft:
 * it is not live until a different reviewer approves it and it is published. Hours, weeks, module order, ids, lessons and questions never change from here.
 */
export function CurriculumTools({json, setJson, courseId}: {json: string; setJson: (s: string) => void; courseId: string}) {
  const [mode, setMode] = useState<Mode>('form'), [res, setRes] = useState<{message: string; errors: string[]; warnings: string[]} | null>(null);
  const body = useMemo(() => { try { const b = JSON.parse(json); return b && typeof b === 'object' && !Array.isArray(b) ? b : null; } catch { return null; } }, [json]);
  const set = (next: any) => setJson(JSON.stringify(next, null, 2));
  const edit = (fn: (b: any) => void) => { const b = structuredClone(body); fn(b); set(b); };
  const hasSyllabus = !!body?.syllabus?.modules?.length;
  const brief = useMemo(() => (body ? briefFromCourse(body) : null), [body]);
  if (!body) return <section aria-label="Curriculum tools"><h3>Curriculum, syllabus and weekly plan</h3><p role="alert">The content below is not valid JSON yet, so the form and uploads are switched off. Fix it in the advanced editor first.</p></section>;

  const onFile = async (f: File | undefined) => {
    if (!f) return; if (f.size > 2_000_000) { setRes({message: '', errors: ['That file is larger than 2 MB.'], warnings: []}); return; }
    const r = importFile(body, f.name, await f.text()); setRes({message: r.message, errors: r.errors, warnings: r.warnings}); if (r.message) set(r.course);
  };
  const warn = useMemo(() => { if (!brief) return null; try { return checkOverlay(overlayFromCourse(body), brief); } catch { return null; } }, [body, brief]);

  return (
    <section aria-label="Curriculum tools" className="cur-tools">
      <h3>Curriculum, syllabus and weekly plan</h3>
      <p>Enter or upload the wording of this course&apos;s syllabus, weekly plan, labs and portfolio project. Hours, week count, module order, lessons and practice questions are not changed from here. Everything stays a draft until it is reviewed and published.</p>
      <div className="cur-tabs" role="tablist" aria-label="How to add content">
        {([['form', 'Fill in a form'], ['upload', 'Upload a file'], ['download', 'Download a copy to edit']] as [Mode, string][]).map(([m, l]) => <button key={m} role="tab" type="button" aria-selected={mode === m} className={mode === m ? '' : 'sec'} onClick={() => setMode(m)}>{l}</button>)}
      </div>

      {mode === 'upload' && <div role="tabpanel">
        <label>Choose a file <span>(curriculum text .json, weekly plan .csv, or syllabus modules .csv)</span><input type="file" accept=".json,.csv,.txt,application/json,text/csv" onChange={e => { void onFile(e.target.files?.[0]); e.target.value = ''; }} /></label>
        <ul className="cur-help">
          <li><strong>Weekly plan spreadsheet:</strong> one row per week. Topics go in one cell, one per line. Download the template, fill it in Excel or Google Sheets, save as CSV and upload it.</li>
          <li><strong>Syllabus spreadsheet:</strong> one row per module with its objective, units, lab brief, evidence and assessment.</li>
          <li><strong>Curriculum text (.json):</strong> everything at once: outcomes, modules, weeks, labs, portfolio project and sources. It must match this course&apos;s modules and weeks exactly.</li>
          <li><strong>A whole course file (.json)</strong> replaces the draft, and the studio&apos;s quality checks then run when you save.</li>
          <li>Practice questions are entered or imported under <Link prefetch={false} href="/admin/questions">Assessments → Questions</Link>; teaching files are attached below.</li>
        </ul>
      </div>}

      {mode === 'download' && <div role="tabpanel">
        <p>Download the current draft, change it in a spreadsheet or text editor, then upload it back here.</p>
        <p className="cur-btns">
          <button type="button" onClick={() => save(`${courseId}-weekly-plan.csv`, weeksToCsv(body), 'text/csv;charset=utf-8')}>Weekly plan (CSV)</button>
          <button type="button" disabled={!hasSyllabus} onClick={() => save(`${courseId}-syllabus-modules.csv`, modulesToCsv(body), 'text/csv;charset=utf-8')}>Syllabus modules (CSV)</button>
          <button type="button" disabled={!hasSyllabus} onClick={() => save(`${courseId}-curriculum.json`, JSON.stringify(overlayFromCourse(body), null, 2), 'application/json')}>Curriculum text (JSON)</button>
          <button type="button" className="sec" onClick={() => save(`${courseId}-course.json`, JSON.stringify(body, null, 2), 'application/json')}>Whole course (JSON)</button>
        </p>
        {!hasSyllabus && <p className="cc-note">This course has no imported syllabus, so only the weekly plan and the whole course can be downloaded.</p>}
      </div>}

      {mode === 'form' && <div role="tabpanel" className="cur-form">
        <details><summary>Overview: outcome, prerequisites, tools</summary>
          <label>What the learner can do at the end <span>(one sentence)</span><input value={body.oneLineOutcome ?? ''} maxLength={200} onChange={e => edit(b => { b.oneLineOutcome = e.target.value; })} /></label>
          <label>Prerequisites <span>(one per line)</span><textarea rows={3} value={lines(body.prerequisites)} onChange={e => edit(b => { b.prerequisites = toLines(e.target.value); })} /></label>
          <label>Tools <span>(one per line, say how each is used)</span><textarea rows={5} value={lines(body.tools)} onChange={e => edit(b => { b.tools = toLines(e.target.value); })} /></label>
          <label>What the learner can show or apply for <span>(3 to 5 lines; no promises of jobs or certificates)</span><textarea rows={4} value={lines(body.careerOutcomes)} onChange={e => edit(b => { b.careerOutcomes = toLines(e.target.value); })} /></label>
        </details>

        <details><summary>Syllabus: {body.modules?.length ?? 0} modules</summary>
          {body.modules?.map((m: any, i: number) => { const sm = body.syllabus?.modules?.[i]; return (
            <details key={m.id} className="cur-item"><summary>{m.id} · {m.title}{m.hours ? ` · ${m.hours} h` : ''} <span>(weeks {m.weeks?.[0]}{m.weeks?.length > 1 ? '–' + m.weeks[m.weeks.length - 1] : ''})</span></summary>
              <label>Objective<textarea rows={2} value={m.objective ?? ''} onChange={e => edit(b => { b.modules[i].objective = e.target.value; })} /></label>
              {sm && <>
                <label>Units <span>(one per line; numbering is added for you)</span><textarea rows={7} value={lines(sm.units?.map(stripUnit))} onChange={e => edit(b => { b.syllabus.modules[i].units = toLines(e.target.value).map((u, k) => `Unit ${sm.seq}.${k + 1}: ${stripUnit(u)}`); })} /></label>
                <label>Hands-on lab<textarea rows={3} value={sm.labBrief ?? ''} onChange={e => edit(b => { b.syllabus.modules[i].labBrief = e.target.value; })} /></label>
                <label>Evidence the learner hands in<textarea rows={2} value={sm.evidence ?? ''} onChange={e => edit(b => { b.syllabus.modules[i].evidence = e.target.value; })} /></label>
                <label>How it is assessed<textarea rows={2} value={sm.assessment ?? ''} onChange={e => edit(b => { b.syllabus.modules[i].assessment = e.target.value; })} /></label>
              </>}
            </details>); })}
        </details>

        <details><summary>Weekly plan: {body.weeks?.length ?? 0} weeks</summary>
          {body.weeks?.map((w: any, i: number) => (
            <details key={w.n} className="cur-item"><summary>Week {w.n} · {w.title} <span>({w.hours ?? '?'} h)</span></summary>
              <label>Title<input value={w.title ?? ''} maxLength={120} onChange={e => edit(b => { b.weeks[i].title = e.target.value; })} /></label>
              <label>Topics <span>(3 to 6, one per line)</span><textarea rows={6} value={lines(w.theory)} onChange={e => edit(b => { b.weeks[i].theory = toLines(e.target.value); })} /></label>
              <label>Hands-on lab<textarea rows={3} value={w.lab ?? ''} onChange={e => edit(b => { b.weeks[i].lab = e.target.value; })} /></label>
              <label>Deliverable the learner hands in<textarea rows={2} value={w.deliverable ?? ''} onChange={e => edit(b => { b.weeks[i].deliverable = e.target.value; })} /></label>
              <label>Weekly checkpoint<textarea rows={2} value={w.checkpoint ?? ''} onChange={e => edit(b => { b.weeks[i].checkpoint = e.target.value; })} /></label>
              <label>Homework <span>(optional)</span><textarea rows={2} value={w.homework ?? ''} onChange={e => edit(b => { if (e.target.value) b.weeks[i].homework = e.target.value; else delete b.weeks[i].homework; })} /></label>
            </details>))}
        </details>

        {body.projects?.[0] && <details><summary>Portfolio project</summary>
          <label>Title<input value={body.projects[0].title ?? ''} onChange={e => edit(b => { b.projects[0].title = e.target.value; })} /></label>
          <label>The problem the learner solves<textarea rows={4} value={body.projects[0].problem ?? ''} onChange={e => edit(b => { b.projects[0].problem = e.target.value; })} /></label>
          <label>Tasks <span>(4 to 7, one per line)</span><textarea rows={6} value={lines(body.projects[0].tasks)} onChange={e => edit(b => { b.projects[0].tasks = toLines(e.target.value); })} /></label>
          <label>Sample input<textarea rows={2} value={body.projects[0].sampleInput ?? ''} onChange={e => edit(b => { b.projects[0].sampleInput = e.target.value; })} /></label>
          <label>Expected output<textarea rows={2} value={body.projects[0].expectedOutput ?? ''} onChange={e => edit(b => { b.projects[0].expectedOutput = e.target.value; })} /></label>
        </details>}
        <p className="cur-save">Changes appear in the advanced editor below. Use <strong>Save draft</strong> to keep them and run the quality checks.</p>
      </div>}

      {res && <div role="status" className="cur-res">
        {res.message && <p className="st-msg ok">{res.message}</p>}
        {res.errors.length > 0 && <div role="alert"><p className="st-msg err">Nothing was changed.</p><ul>{res.errors.slice(0, 20).map((e, i) => <li key={i}>{e}</li>)}</ul></div>}
        {res.warnings.length > 0 && <details open><summary>{res.warnings.length} note{res.warnings.length === 1 ? '' : 's'} to look at</summary><ul>{res.warnings.slice(0, 30).map((e, i) => <li key={i}>{e}</li>)}</ul></details>}
      </div>}
      {warn && warn.warnings.length > 0 && <details><summary>Curriculum advice for this draft ({warn.warnings.length})</summary><ul>{warn.warnings.slice(0, 30).map((e, i) => <li key={i}>{e}</li>)}</ul></details>}
    </section>
  );
}
