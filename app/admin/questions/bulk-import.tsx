'use client';
import {useRef, useState} from 'react';

type Row = {line: number; status: 'ok' | 'duplicate' | 'error'; errors: string[]; preview: {type: string; week: number; level: string; skill: string; question: string} | null};
type Result = {committed: boolean; imported?: number; summary: {total: number; valid: number; duplicates: number; errors: number}; rows: Row[]};

async function post(body: unknown) {
  const r = await fetch('/api/quiz', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
  const j = await r.json(); if (!r.ok) throw new Error(j.error || 'The file could not be checked.'); return j as Result;
}

/** Upload a CSV or JSON file of questions with answers. The file is checked first and every problem is listed by row; only then is it imported (as drafts). */
export function BulkImport({course, onDone}: {course: string; onDone: (message: string) => void}) {
  const [file, setFile] = useState<{name: string; text: string; format: 'csv' | 'json'} | null>(null), [result, setResult] = useState<Result | null>(null), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function choose(f: File | undefined) {
    setResult(null); setError(''); setFile(null); if (!f) return;
    if (f.size > 1_400_000) { setError('The file is larger than 1.4 MB. Split it into smaller files.'); return; }
    if (!/\.(csv|json)$/i.test(f.name)) { setError('Choose a .csv or .json file. In Excel, use Save As, then "CSV UTF-8".'); return; }
    const text = await f.text(), format = /\.json$/i.test(f.name) ? 'json' as const : 'csv' as const;
    setFile({name: f.name, text, format}); setBusy(true);
    try { setResult(await post({action: 'import-questions', courseId: course, format, text, commit: false})); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function commit() {
    if (!file) return; setBusy(true); setError('');
    try { const r = await post({action: 'import-questions', courseId: course, format: file.format, text: file.text, commit: true}); setResult(r); setFile(null); if (input.current) input.current.value = ''; onDone(`${r.imported} question${r.imported === 1 ? '' : 's'} imported as drafts. Send them for review; a different person approves.`); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <details className="cc-mod"><summary>Bulk import questions with answers</summary>
      <div style={{display: 'grid', gap: 10, maxWidth: 900}}>
        <ol className="cc-note" style={{margin: 0, paddingLeft: 18}}>
          <li><a href="/api/quiz?op=import-template" download>Download the template</a> (CSV). It has one worked example of each question type.</li>
          <li>Fill one question per row, in English and Tamil. <strong>answer</strong> is the number or letter of the correct option (for several answers: <code>1,3</code>). For <em>sequence</em>, list the steps in the correct order. For <em>match</em>, write each pair as <code>left =&gt; right</code>.</li>
          <li>Save as <strong>CSV UTF-8</strong> (so Tamil stays readable) and choose the file below. It is checked first and nothing is saved until you press Import. A JSON file in the same shape as the question form also works.</li>
        </ol>
        <label>File (.csv or .json, up to 300 questions)<input ref={input} type="file" accept=".csv,.json,text/csv,application/json" onChange={e => void choose(e.target.files?.[0])} /></label>
        {busy && <p role="status">Checking…</p>}
        {error && <p className="st-msg err" role="alert">{error}</p>}
        {result && <>
          <p role="status"><strong>{result.summary.total}</strong> row{result.summary.total === 1 ? '' : 's'} read: <strong>{result.summary.valid}</strong> ready to import{result.summary.duplicates ? `, ${result.summary.duplicates} already in the bank` : ''}{result.summary.errors ? `, ${result.summary.errors} with problems` : ''}.</p>
          {result.committed ? <p className="st-msg ok" role="status">Imported {result.imported}. They are drafts until reviewed.</p> : file && <div><button disabled={busy || !result.summary.valid} onClick={() => void commit()}>Import {result.summary.valid} question{result.summary.valid === 1 ? '' : 's'}</button>{result.summary.errors ? <small> Rows with problems are skipped; fix them in the file and upload it again.</small> : null}</div>}
          <div className="st-wrap"><table><thead><tr><th scope="col">Row</th><th scope="col">Result</th><th scope="col">Week</th><th scope="col">Type</th><th scope="col">Question</th><th scope="col">Problems</th></tr></thead><tbody>
            {result.rows.map(r => <tr key={r.line}><td>{r.line}</td><td>{r.status === 'ok' ? 'Ready' : r.status === 'duplicate' ? 'Already there' : 'Problem'}</td><td>{r.preview?.week ?? '—'}</td><td>{r.preview?.type ?? '—'}</td><td>{r.preview?.question ?? '—'}</td><td>{r.errors.join(' ')}</td></tr>)}</tbody></table></div></>}
      </div></details>
  );
}
