'use client';
import {roleLabel} from '@/lib/nav';
import {useRef, useState} from 'react';
import {Msg} from '@/app/portal-kit';
import {PageHeader} from '@/app/ds';

type Row = {line: number; name: string; email: string; role: string; status: string; errors: string[]};
type Result = {committed: boolean; invited?: number; failed?: number; summary: {total: number; valid: number; exists: number; errors: number}; rows: Row[]};
const label: Record<string, string> = {ok: 'Ready', exists: 'Already has an account', error: 'Problem', invited: 'Invited', failed: 'Not invited'};

export default function BulkAccounts() {
  const [file, setFile] = useState<{name: string; text: string} | null>(null), [result, setResult] = useState<Result | null>(null), [busy, setBusy] = useState(false), [msg, setMsg] = useState<{t: 'ok' | 'err'; m: string} | null>(null);
  const input = useRef<HTMLInputElement>(null);
  async function call(text: string, commit: boolean) {
    const r = await fetch('/api/portal', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'admin-bulk-invite', text, commit})}), j = await r.json();
    if (!r.ok) throw new Error(j.error || 'The file could not be processed.'); return j as Result;
  }
  async function choose(f: File | undefined) {
    setResult(null); setMsg(null); setFile(null); if (!f) return;
    if (!/\.csv$/i.test(f.name)) { setMsg({t: 'err', m: 'Choose a .csv file. In Excel, use Save As, then "CSV UTF-8".'}); return; }
    if (f.size > 190_000) { setMsg({t: 'err', m: 'The file is too large. Split it into smaller files.'}); return; }
    const text = await f.text(); setFile({name: f.name, text}); setBusy(true);
    try { setResult(await call(text, false)); } catch (e) { setMsg({t: 'err', m: (e as Error).message}); } finally { setBusy(false); }
  }
  async function send() {
    if (!file || !confirm(`Send ${result?.summary.valid} invitation email${result?.summary.valid === 1 ? '' : 's'}? Each person gets their own single-use link.`)) return;
    setBusy(true);
    try { const r = await call(file.text, true); setResult(r); setFile(null); if (input.current) input.current.value = ''; setMsg({t: r.failed ? 'err' : 'ok', m: `${r.invited} invited${r.failed ? `, ${r.failed} could not be invited (see the list)` : ''}.`}); }
    catch (e) { setMsg({t: 'err', m: (e as Error).message}); } finally { setBusy(false); }
  }
  return (
    <main id="main" className="st">
      <PageHeader eyebrow="Administration" title="Bulk accounts" />
      <p>Invite a whole class or team from a spreadsheet. Nobody is given a password: each person receives a single-use link by email to choose their own.</p>
      <ol className="cc-note" style={{paddingLeft: 18}}>
        <li><a href="/api/portal?op=bulk-template" download="adivas-accounts-template.csv" onClick={e => { e.preventDefault(); const t = 'name,email,phone,place,role,audience\r\nMeena Kumar,meena.kumar@example.com,9876543210,Madurai,learner,college\r\nArun Prakash,arun.prakash@example.com,9876500000,Trichy,learner,school\r\n'; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + t], {type: 'text/csv'})); a.download = 'adivas-accounts-template.csv'; a.click(); }}>Download the template</a>. Role is learner, parent, trainer, counsellor and so on; audience is school, college or professional. Up to 100 people per file.</li>
        <li>Save as <strong>CSV UTF-8</strong> and choose the file. It is checked first; nothing is sent until you confirm.</li>
      </ol>
      <Msg m={msg} />
      <label>File (.csv)<input ref={input} type="file" accept=".csv,text/csv" onChange={e => void choose(e.target.files?.[0])} /></label>
      {busy && <p role="status">Working…</p>}
      {result && <>
        <p role="status"><strong>{result.summary.total}</strong> row{result.summary.total === 1 ? '' : 's'}: <strong>{result.summary.valid}</strong> ready{result.summary.exists ? `, ${result.summary.exists} already have an account` : ''}{result.summary.errors ? `, ${result.summary.errors} with problems` : ''}.</p>
        {!result.committed && file && <p><button disabled={busy || !result.summary.valid} onClick={() => void send()}>Send {result.summary.valid} invitation{result.summary.valid === 1 ? '' : 's'}</button></p>}
        <div className="st-wrap"><table><thead><tr><th scope="col">Row</th><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Role</th><th scope="col">Result</th><th scope="col">Problems</th></tr></thead><tbody>
          {result.rows.map(r => <tr key={r.line}><td>{r.line}</td><td>{r.name}</td><td>{r.email}</td><td>{roleLabel[r.role] || r.role}</td><td>{label[r.status] || r.status}</td><td>{r.errors.join(' ')}</td></tr>)}</tbody></table></div></>}
    </main>
  );
}
