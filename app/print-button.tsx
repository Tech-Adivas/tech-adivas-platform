'use client';
import {Printer} from 'lucide-react';

/** Opens every section, then prints, so "Save as PDF" produces the complete syllabus rather than only the opened parts. */
export function PrintButton({label = 'Print or save the syllabus as PDF'}: {label?: string}) {
  return <button type="button" className="cc-print" onClick={() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); window.print(); }}><Printer size={16} aria-hidden="true" /> {label}</button>;
}
