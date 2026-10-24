import {readFileSync, existsSync} from 'node:fs';
import {join} from 'node:path';
import {PDFDocument, PDFFont, StandardFonts, rgb} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';

/**
 * The ADIVAS certificate of completion as a PDF (A4 landscape), filled in on the institute's official red-and-gold template
 * (public/brand/certificate-a4-300dpi.jpg, 3508 x 2481 = A4 at 300 dpi; the static design and both signatures are part of the artwork).
 * The logo is the separate high-resolution public/brand/certificate-logo.png, and every filled-in word is vector text, so the print stays sharp.
 * Printed from the issued record: learner name (on the first line), course (on the second), certificate ID and issue date (on their lines), and a small note on where to check it
 * (the public /verify page) between the signatures. A name in another script (for example Tamil) is drawn with the bundled Noto Sans Tamil font.
 * Positions are in the template's own pixels (3508 x 2481) and scaled to the page.
 */
export type CertificateData = {name: string; course: string; issuedAt: number; code: string; startedAt?: number | null; endedAt?: number | null; duration?: string; baseUrl: string};
const W = 841.89, H = 595.28, S = W / 3508, INK = rgb(0.1, 0.1, 0.14);
const pub = (...p: string[]) => join(process.cwd(), 'public', ...p);
const latin = (s: string) => /^[\x20-\x7E -ÿ]+$/.test(s);
const x = (px: number) => px * S, y = (px: number) => H - px * S;
const dateIn = (ms: number) => new Date(ms).toLocaleDateString('en-GB', {day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Kolkata'});   // 24/10/2026

function fit(font: PDFFont, text: string, size: number, maxPx: number, min = 8) { while (size > min && font.widthOfTextAtSize(text, size) > maxPx * S) size -= 0.5; return size; }

export async function buildCertificatePdf(d: CertificateData): Promise<Uint8Array> {
  const doc = await PDFDocument.create(); doc.registerFontkit(fontkit);
  doc.setTitle(`Certificate of Completion: ${d.course}`); doc.setAuthor('ADIVAS School of Future Technologies'); doc.setSubject(`Issued to ${d.name}`); doc.setProducer('ADIVAS School of Future Technologies');
  doc.setCreationDate(new Date(d.issuedAt)); doc.setModificationDate(new Date(d.issuedAt));
  const page = doc.addPage([W, H]);
  const tpl = pub('brand', 'certificate-a4-300dpi.jpg');
  if (existsSync(tpl)) page.drawImage(await doc.embedJpg(readFileSync(tpl)), {x: 0, y: 0, width: W, height: H});
  const logo = pub('brand', 'certificate-logo.png');
  if (existsSync(logo)) { const img = await doc.embedPng(readFileSync(logo)), w = 1420, h = w * img.height / img.width; page.drawImage(img, {x: x(1778 - w / 2), y: y(376 + h / 2), width: w * S, height: h * S}); }
  const sans = await doc.embedFont(StandardFonts.Helvetica), sansB = await doc.embedFont(StandardFonts.HelveticaBold), nameLatin = await doc.embedFont(StandardFonts.TimesRomanBoldItalic);
  let nameFont: PDFFont = nameLatin, titleFont: PDFFont = sansB;
  if (!latin(d.name + d.course)) { const f = pub('fonts', 'NotoSansTamil.ttf'); if (existsSync(f)) { const tamil = await doc.embedFont(readFileSync(f), {subset: true}); if (!latin(d.name)) nameFont = tamil; if (!latin(d.course)) titleFont = tamil; } }
  const centre = (t: string, f: PDFFont, size: number, cx: number, baselinePx: number, color = INK) => page.drawText(t, {x: x(cx) - f.widthOfTextAtSize(t, size) / 2, y: y(baselinePx), size, font: f, color});

  // Learner name sits on the first line, the course on the second (both lines are part of the template)
  centre(d.name, nameFont, fit(nameFont, d.name, 34, 1900, 16), 1754, 1232);
  const course = d.course.replace(/\s+/g, ' ').trim();
  // The template has one line for the course: a long title shrinks to fit it (never wraps over the printed wording above)
  centre(course, titleFont, fit(titleFont, course, 19, 2000, 7), 1754, 1460);

  // Certificate ID and issue date on their lines at the foot
  const id = d.code, date = dateIn(d.issuedAt);
  page.drawText(id, {x: x(1330), y: y(2314), size: fit(sansB, id, 10, 340, 6), font: sansB, color: INK});
  page.drawText(date, {x: x(2830), y: y(2314), size: fit(sansB, date, 10.5, 410, 6), font: sansB, color: INK});

  // Where to check it: the public page, in small type between the signatures (no QR code on this template)
  const host = d.baseUrl.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  centre('Verify this certificate at', sans, 6, 1822, 1960, rgb(0.36, 0.38, 0.43)); centre(`${host}/verify`, sansB, 6.5, 1822, 1998, rgb(0.36, 0.38, 0.43));
  return doc.save();
}
