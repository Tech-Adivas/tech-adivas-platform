import {GST_APPLIES} from './fee-format';
import {PDFDocument, PDFFont, StandardFonts, rgb} from 'pdf-lib';
import type {PublicCourseOverview} from './public-course-overview';
import {pdfText} from './pdf-text';
import {CONTACT_PHONE_LABEL, OFFICE_ADDRESS, SCHOOL_SITE} from './site';

/**
 * A one-to-three page PDF of a course's PUBLIC overview: outcome, who it suits, what you can do afterwards, the modules and what you finish each with, the weekly topic
 * titles and the portfolio project. It is built from the same public projection as the course page (lib/public-course-overview.ts), so the private weekly plan, labs
 * and question banks never appear in it. Standard PDF fonts only: text is reduced to characters they can draw.
 */
export type SyllabusData = {id: string; title: string; level: string; duration: string; subject: string; fee: number | null; overview: PublicCourseOverview};

const A4 = [595.28, 841.89] as const, M = 48, INK = rgb(0.1, 0.13, 0.2), MUTED = rgb(0.36, 0.38, 0.43), RED = rgb(0.78, 0.04, 0.1);
const rupees = (n: number) => 'Rs ' + n.toLocaleString('en-IN');

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const out: string[] = [];
  for (const para of pdfText(text).split('\n')) {
    let cur = '';
    for (const w of para.split(/\s+/).filter(Boolean)) { const t = cur ? cur + ' ' + w : w; if (font.widthOfTextAtSize(t, size) <= width || !cur) cur = t; else { out.push(cur); cur = w; } }
    out.push(cur);
  }
  return out;
}

export async function buildSyllabusPdf(d: SyllabusData): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`${pdfText(d.title)}: syllabus overview`); doc.setAuthor('ADIVAS School of Future Technologies'); doc.setProducer('ADIVAS School of Future Technologies'); doc.setCreationDate(new Date()); doc.setModificationDate(new Date());
  const reg = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  let page = doc.addPage([...A4]), y = A4[1] - M, n = 1;
  const width = A4[0] - 2 * M;
  const footer = () => { page.drawText(pdfText(`ADIVAS School of Future Technologies | ${OFFICE_ADDRESS.line2} | ${CONTACT_PHONE_LABEL} | ${SCHOOL_SITE.replace('https://', '')}/school/courses/${d.id}`), {x: M, y: 28, size: 8, font: reg, color: MUTED}); page.drawText(String(n), {x: A4[0] - M - 8, y: 28, size: 8, font: reg, color: MUTED}); };
  const room = (h: number) => { if (y - h < 56) { footer(); page = doc.addPage([...A4]); n++; y = A4[1] - M; } };
  const para = (t: string, o: {size?: number; font?: PDFFont; color?: ReturnType<typeof rgb>; gap?: number; indent?: number} = {}) => {
    const size = o.size ?? 10, font = o.font ?? reg, lead = size * 1.4, indent = o.indent ?? 0;
    for (const line of wrap(t, font, size, width - indent)) { room(lead); page.drawText(line, {x: M + indent, y: y - size, size, font, color: o.color ?? INK}); y -= lead; }
    y -= o.gap ?? 4;
  };
  const head = (t: string) => { room(34); y -= 8; para(t, {size: 12, font: bold, color: RED, gap: 3}); };

  page.drawRectangle({x: 0, y: A4[1] - 8, width: A4[0], height: 8, color: RED});
  para('ADIVAS School of Future Technologies, Madurai', {size: 9, font: bold, color: MUTED, gap: 2});
  para(d.title, {size: 20, font: bold, gap: 4});
  para(`${d.level} | ${d.duration} | ${d.subject}`, {size: 10, color: MUTED, gap: 2});
  para(d.fee ? `Course fee ${rupees(d.fee)}.${GST_APPLIES ? ' GST as applicable is charged separately; a counsellor gives you the full cost.' : ' A counsellor gives you the full cost.'}` : `The course fee is confirmed by a counsellor.${GST_APPLIES ? ' GST as applicable is charged separately.' : ''}`, {size: 10, gap: 8});
  head('What you will be able to do'); para(d.overview.outcome, {gap: 4});
  for (const o of d.overview.outcomes) para('- ' + o, {indent: 6, gap: 2});
  if (d.overview.prerequisites.length) { head('Who it suits and what to know first'); for (const p of d.overview.prerequisites) para('- ' + p, {indent: 6, gap: 2}); }
  head('Modules');
  d.overview.modules.forEach((m, i) => { para(`${i + 1}. ${m.title}`, {font: bold, gap: 1}); para(m.concept, {indent: 12, gap: 1}); if (m.finish) para('You finish with: ' + m.finish, {indent: 12, color: MUTED, gap: 4}); });
  head('Week by week (topics)'); d.overview.concepts.forEach(c => para(`Week ${c.week}: ${c.title}`, {size: 9, gap: 1}));
  head('Portfolio project'); para(d.overview.project, {gap: 6});
  para('Course outlines are written for 2026 by Tech Adivas engineers and expert review is in progress. This overview shows the topics; a counsellor confirms what the current batch covers, batch dates, timings and payment options. ADIVAS does not guarantee a job.', {size: 8.5, color: MUTED});
  footer();
  return doc.save();
}
