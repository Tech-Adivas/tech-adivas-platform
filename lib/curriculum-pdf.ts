import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {PDFDocument, PDFFont, PDFPage, StandardFonts, rgb} from 'pdf-lib';
import type {CourseContent} from './course-content';
import {pdfText} from './pdf-text';
import {CONTACT_PHONE_LABEL, OFFICE_ADDRESS, SCHOOL_SITE} from './site';

/**
 * The curriculum document for a course version: a compact, branded A4 PDF to share with a learner, parent or employer. It carries only the curriculum
 * (outcomes, modules, weekly plan, project, assessment). It never carries studio text such as "Preview only", review status, fees, answers or question banks.
 * Standard PDF fonts only: text is reduced to characters they can draw.
 */
export type CurriculumPdfInput = {title: string; version: number | string; body: CourseContent; level?: string; programType?: string; subject?: string; duration?: string};

const W = 595.28, H = 841.89, M = 44, TOP = 66, BOTTOM = 52, CW = W - 2 * M;
const INK = rgb(0.09, 0.1, 0.14), MUTED = rgb(0.38, 0.4, 0.46), LINE = rgb(0.86, 0.87, 0.9), RED = rgb(0.78, 0.04, 0.1), TINT = rgb(0.97, 0.95, 0.95), WHITE = rgb(1, 1, 1);
const pub = (...p: string[]) => join(process.cwd(), 'public', ...p);
const r1 = (n: number) => Math.round(n * 10) / 10;

export async function buildCurriculumPdf(d: CurriculumPdfInput): Promise<Uint8Array> {
  const c = d.body, doc = await PDFDocument.create(), reg = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold), ital = await doc.embedFont(StandardFonts.HelveticaOblique);
  const title = pdfText(d.title);
  doc.setTitle(`${title}: curriculum`); doc.setAuthor('ADIVAS School of Future Technologies'); doc.setProducer('ADIVAS School of Future Technologies'); doc.setCreationDate(new Date()); doc.setModificationDate(new Date());
  const logoFile = pub('brand', 'ta-mark-white.png'), logo = existsSync(logoFile) ? await doc.embedPng(readFileSync(logoFile)) : null;
  const pages: PDFPage[] = []; let page!: PDFPage, y = 0;
  const wrap = (t: string, f: PDFFont, s: number, w: number) => {
    const out: string[] = [];
    for (const para of pdfText(t).split('\n')) { let cur = ''; for (const word of para.split(/\s+/).filter(Boolean)) { const x = cur ? cur + ' ' + word : word; if (f.widthOfTextAtSize(x, s) <= w || !cur) cur = x; else { out.push(cur); cur = word; } } out.push(cur); }
    return out;
  };
  const newPage = () => {
    page = doc.addPage([W, H]); pages.push(page); y = H - TOP;
    if (pages.length > 1) { page.drawRectangle({x: 0, y: H - 6, width: W, height: 6, color: RED}); page.drawText(title, {x: M, y: H - 30, size: 8, font: bold, color: MUTED}); page.drawLine({start: {x: M, y: H - 38}, end: {x: W - M, y: H - 38}, thickness: 0.5, color: LINE}); }
  };
  const room = (h: number) => { if (y - h < BOTTOM) newPage(); };
  /** Draws wrapped text at x with a column width and returns the height used. Splits across pages line by line unless `keep` is set. */
  const text = (t: string, o: {x?: number; w?: number; size?: number; font?: PDFFont; color?: ReturnType<typeof rgb>; gap?: number} = {}) => {
    const size = o.size ?? 9, f = o.font ?? reg, x = o.x ?? M, w = o.w ?? CW, lead = size * 1.38;
    for (const line of wrap(t, f, size, w)) { room(lead); page.drawText(line, {x, y: y - size, size, font: f, color: o.color ?? INK}); y -= lead; }
    y -= o.gap ?? 3;
  };
  const section = (t: string) => { room(46); y -= 8; page.drawRectangle({x: M, y: y - 12, width: 3, height: 13, color: RED}); page.drawText(pdfText(t).toUpperCase(), {x: M + 9, y: y - 10, size: 9.5, font: bold, color: INK}); y -= 14; page.drawLine({start: {x: M, y}, end: {x: W - M, y}, thickness: 0.5, color: LINE}); y -= 7; };
  const bullets = (items: string[], o: {x?: number; w?: number; size?: number} = {}) => { for (const it of items) { const x = (o.x ?? M) + 9, size = o.size ?? 9; room(size * 1.4); page.drawCircle({x: x - 5, y: y - size * 0.62, size: 1.2, color: RED}); text(it, {x, w: (o.w ?? CW) - 9, size, gap: 1.5}); } y -= 3; };

  // Cover band
  newPage();
  page.drawRectangle({x: 0, y: H - 128, width: W, height: 128, color: RED});
  if (logo) { const s = 34 / logo.height; page.drawImage(logo, {x: M, y: H - 58, width: logo.width * s, height: 34}); }
  page.drawText('ADIVAS SCHOOL OF FUTURE TECHNOLOGIES', {x: M + 48, y: H - 40, size: 8.5, font: bold, color: WHITE});
  page.drawText('Madurai | Curriculum document', {x: M + 48, y: H - 52, size: 8, font: reg, color: rgb(1, 0.85, 0.86)});
  const tl = wrap(d.title, bold, 21, CW); tl.slice(0, 2).forEach((l, i) => page.drawText(l, {x: M, y: H - 92 - i * 25, size: 21, font: bold, color: WHITE}));
  const sub = c.meta?.subtitle ? pdfText(c.meta.subtitle) : pdfText(c.oneLineOutcome).slice(0, 110);
  if (tl.length < 2) page.drawText(sub, {x: M, y: H - 112, size: 10, font: ital, color: rgb(1, 0.9, 0.9)});
  y = H - 128 - 18;

  // Key facts: two compact rows of four
  const hours = r1(c.modules.reduce((n, m) => n + (m.hours || 0), 0)), weeks = c.weeks.length, topics = c.syllabus ? c.syllabus.modules.reduce((n, m) => n + m.units.length, 0) : c.weeks.reduce((n, w) => n + w.theory.length, 0);
  const facts: [string, string][] = [['Duration', d.duration || `${weeks} weeks`], ['Guided hours', hours ? `${hours} h` : '-'], ['Level', d.level || c.meta?.level || '-'], ['Modules', String(c.modules.length)],
    ['Weekly plans', String(weeks)], ['Topics', String(topics)], ['Projects', String(c.projects.length)], ['Subject', d.subject || c.meta?.category || '-']];
  const cw4 = CW / 4, rowH = 34; room(rowH * 2 + 6);
  facts.forEach(([k, v], i) => { const cx = M + (i % 4) * cw4, cy = y - Math.floor(i / 4) * rowH; page.drawRectangle({x: cx, y: cy - rowH + 3, width: cw4 - 4, height: rowH - 3, color: TINT});
    page.drawText(pdfText(k).toUpperCase(), {x: cx + 8, y: cy - 12, size: 6.5, font: bold, color: MUTED}); const vv = wrap(v, bold, 9.5, cw4 - 18)[0]; page.drawText(vv, {x: cx + 8, y: cy - 25, size: 9.5, font: bold, color: INK}); });
  y -= rowH * 2 + 6;

  section('Overview'); text(c.meta?.description || c.oneLineOutcome, {size: 9.5, gap: 4});
  const deliveryLine = [c.prerequisites.join(' '), c.tools.length ? 'Tools: ' + c.tools.join(', ') + '.' : ''].filter(Boolean).join(' '); text(deliveryLine, {size: 8.5, color: MUTED, gap: 2});

  section('What you will be able to do'); bullets(c.outcomes.map(o => o.text));
  if (c.audiences.length) { section('Who it suits'); bullets(c.audiences.map(a => a.fit)); }

  section('Modules');
  const syl = c.syllabus;
  c.modules.forEach((m, i) => {
    const wk = m.weeks.length > 1 ? `Weeks ${m.weeks[0]}-${m.weeks[m.weeks.length - 1]}` : `Week ${m.weeks[0]}`, meta = [wk, m.hours ? `${r1(m.hours)} h` : ''].filter(Boolean).join('  |  ');
    const units = (syl?.modules[i]?.units ?? c.weeks.filter(w => m.weeks.includes(w.n)).flatMap(w => w.theory)).map(u => u.replace(/^Unit [\d.]+: /, ''));
    room(48); page.drawRectangle({x: M, y: y - 14, width: 18, height: 14, color: RED}); page.drawText(String(i + 1), {x: M + 9 - bold.widthOfTextAtSize(String(i + 1), 8.5) / 2, y: y - 10.5, size: 8.5, font: bold, color: WHITE});
    page.drawText(wrap(m.title, bold, 10, CW - 150)[0], {x: M + 25, y: y - 11, size: 10, font: bold, color: INK}); page.drawText(pdfText(meta), {x: W - M - reg.widthOfTextAtSize(pdfText(meta), 8), y: y - 10.5, size: 8, font: reg, color: MUTED}); y -= 19;
    text(m.objective, {x: M + 25, w: CW - 25, size: 8.8, color: MUTED, gap: 2});
    if (units.length) text(units.join('  |  '), {x: M + 25, w: CW - 25, size: 8.3, gap: 2});
    const lab = syl?.modules[i]?.labBrief; if (lab) text('Hands-on: ' + lab, {x: M + 25, w: CW - 25, size: 8.3, font: ital, color: MUTED, gap: 2});
    y -= 4;
  });

  section('Weekly plan');
  c.weeks.forEach(w => {
    const topicsText = w.theory.map(t => t.replace(/^Unit [\d.]+: /, '')).join('; '), head = `Week ${w.n}  ${w.title}${w.hours ? `  (${r1(w.hours)} h)` : ''}`;
    room(40); text(head, {font: bold, size: 9, gap: 1}); text(topicsText, {size: 8.3, color: MUTED, w: CW - 12, x: M + 12, gap: 1});
    text('Deliverable: ' + w.deliverable, {size: 8.3, w: CW - 12, x: M + 12, gap: 4});
  });

  c.projects.forEach((p, i) => { section(c.projects.length > 1 ? `Portfolio project ${i + 1}` : 'Portfolio project'); text(p.title, {font: bold, size: 10, gap: 2}); text(p.problem, {gap: 3}); if (p.tasks?.length) bullets(p.tasks, {size: 8.8}); });

  section('Assessment and certification');
  text(c.assessmentBlueprint.weeklyFormat, {size: 8.8, gap: 3});
  const cert = c.certification;
  if (cert) {
    text(`Weighted components (pass mark ${cert.overallPercent}% overall${cert.gates.length ? '; ' + cert.gates.map(g => `${g.label} at least ${g.percent}%`).join('; ') : ''}):`, {font: bold, size: 8.8, gap: 2});
    cert.components.forEach(k => { room(14); page.drawText(pdfText(k.label), {x: M + 9, y: y - 9, size: 8.8, font: reg, color: INK}); const pct = `${k.weight}%${k.mandatory ? ' (required)' : ''}`; page.drawText(pct, {x: W - M - reg.widthOfTextAtSize(pct, 8.8), y: y - 9, size: 8.8, font: bold, color: INK}); y -= 13; page.drawLine({start: {x: M + 9, y: y + 1}, end: {x: W - M, y: y + 1}, thickness: 0.4, color: LINE}); });
    y -= 4;
  } else if (c.assessmentBlueprint.rubric.length) { c.assessmentBlueprint.rubric.forEach(k => { room(14); page.drawText(pdfText(k.criterion), {x: M + 9, y: y - 9, size: 8.8, font: reg, color: INK}); const pct = `${k.weight}%`; page.drawText(pct, {x: W - M - reg.widthOfTextAtSize(pct, 8.8), y: y - 9, size: 8.8, font: bold, color: INK}); y -= 13; }); y -= 4; }
  text(c.meta?.certification || 'ADIVAS certificate of completion with a public verification code. No accreditation is claimed.', {size: 8.5, color: MUTED, gap: 4});
  if (c.careerOutcomes?.length) { section('Where it leads'); bullets(c.careerOutcomes, {size: 8.8}); }
  text('Topics and batch dates are confirmed by a counsellor before enrolment. Fees are shared separately.', {size: 8, font: ital, color: MUTED});

  // Footer on every page: contact line and page number
  const foot = pdfText(`${OFFICE_ADDRESS.line2}  |  ${CONTACT_PHONE_LABEL}  |  ${SCHOOL_SITE.replace('https://', '')}`);
  pages.forEach((p, i) => { p.drawLine({start: {x: M, y: 36}, end: {x: W - M, y: 36}, thickness: 0.5, color: LINE}); p.drawText(foot, {x: M, y: 24, size: 7.5, font: reg, color: MUTED});
    const n = `Version ${d.version}  |  Page ${i + 1} of ${pages.length}`; p.drawText(n, {x: W - M - reg.widthOfTextAtSize(n, 7.5), y: 24, size: 7.5, font: reg, color: MUTED}); });
  return doc.save();
}
