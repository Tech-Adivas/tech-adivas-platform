import {readFileSync, existsSync} from 'node:fs';
import {join} from 'node:path';
import {PDFDocument, PDFFont, StandardFonts, rgb} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import QRCode from 'qrcode';

/**
 * The ADIVAS certificate of completion as a PDF (A4 landscape), filled in on the institute's official template (public/brand/certificate-template.jpg).
 * Everything printed comes from the issued record: certificate ID, date of issue, learner, programme, training period, length in MONTHS (never hours) and a QR link
 * to the public check page. The template's own labels (Certificate ID, Date of issue, Training period, Duration, Training Coordinator, Authorised Signatory) are not redrawn;
 * the two signature images sit above their lines. A name in another script (for example Tamil) is drawn with the bundled Noto Sans Tamil font.
 * Positions below are in the template's own pixels (2000 x 1414) and scaled to the page.
 */
export type CertificateData = {name: string; course: string; issuedAt: number; code: string; startedAt?: number | null; endedAt?: number | null; duration?: string; baseUrl: string};
const W = 841.89, H = 595.28, S = W / 2000, INK = rgb(0.1, 0.13, 0.2), MUTED = rgb(0.36, 0.38, 0.43), RED = rgb(0.78, 0.04, 0.1);
const pub = (...p: string[]) => join(process.cwd(), 'public', ...p);
const latin = (s: string) => /^[\x20-\x7E -ÿ]+$/.test(s);
const x = (px: number) => px * S, y = (px: number) => H - px * S;
const dateIn = (ms: number) => new Date(ms).toLocaleDateString('en-IN', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata'});

function fit(font: PDFFont, text: string, size: number, maxPx: number, min = 10) { while (size > min && font.widthOfTextAtSize(text, size) > maxPx * S) size -= 0.5; return size; }
function wrap(text: string, font: PDFFont, size: number, maxPx: number): string[] {
  const words = text.split(/\s+/), lines: string[] = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (font.widthOfTextAtSize(t, size) <= maxPx * S || !cur) cur = t; else { lines.push(cur); cur = w; } }
  if (cur) lines.push(cur); return lines;
}

export async function buildCertificatePdf(d: CertificateData): Promise<Uint8Array> {
  const doc = await PDFDocument.create(); doc.registerFontkit(fontkit);
  doc.setTitle(`Certificate of Completion: ${d.course}`); doc.setAuthor('ADIVAS School of Future Technologies'); doc.setSubject(`Issued to ${d.name}`); doc.setProducer('ADIVAS School of Future Technologies'); doc.setCreator('ADIVAS School of Future Technologies');
  doc.setCreationDate(new Date(d.issuedAt)); doc.setModificationDate(new Date(d.issuedAt));
  const page = doc.addPage([W, H]);
  const tpl = pub('brand', 'certificate-template.jpg');
  if (existsSync(tpl)) page.drawImage(await doc.embedJpg(readFileSync(tpl)), {x: 0, y: 0, width: W, height: H});
  const sans = await doc.embedFont(StandardFonts.Helvetica), sansB = await doc.embedFont(StandardFonts.HelveticaBold), nameLatin = await doc.embedFont(StandardFonts.TimesRomanBoldItalic);
  let nameFont: PDFFont = nameLatin, titleFont: PDFFont = sansB;
  if (!latin(d.name + d.course)) { const f = pub('fonts', 'NotoSansTamil.ttf'); if (existsSync(f)) { const tamil = await doc.embedFont(readFileSync(f), {subset: true}); if (!latin(d.name)) nameFont = tamil; if (!latin(d.course)) titleFont = tamil; } }
  const centre = (t: string, f: PDFFont, size: number, cx: number, baselinePx: number, color = INK) => page.drawText(t, {x: x(cx) - f.widthOfTextAtSize(t, size) / 2, y: y(baselinePx), size, font: f, color});

  // Top corners: certificate ID (left) and date of issue (right), under the template's labels
  page.drawText(d.code, {x: x(168), y: y(232), size: 11.5, font: sansB, color: INK});
  page.drawText(dateIn(d.issuedAt), {x: x(1596), y: y(232), size: 11.5, font: sansB, color: INK});

  // Learner name on the line, then the programme under "has successfully completed the training programme in"
  centre(d.name, nameFont, fit(nameFont, d.name, 38, 1050, 18), 1000, 766);
  const course = d.course.replace(/\s+/g, ' ').trim();
  let size = fit(titleFont, course, 24, 1500, 14), lines = wrap(course, titleFont, size, 1400);
  if (lines.length > 2) { size = 15; lines = wrap(course, titleFont, size, 1500).slice(0, 2); }
  lines.forEach((l, i) => centre(l, titleFont, size, 1000, 920 + i * 58, INK));

  // Training period and duration (months only), on the template's row
  const row = 1008, start = d.startedAt && d.startedAt > 0 ? dateIn(d.startedAt) : '', end = dateIn(d.endedAt ?? d.issuedAt);
  if (start) centre(start, sansB, 12, 690, row); else centre('Not recorded', sans, 11, 690, row, MUTED);
  centre(end, sansB, 12, 1045, row);
  if (d.duration) centre(d.duration, sansB, 12.5, 1610, row, RED);

  // Signatures above the template's two lines: coordinator (left), authorised signatory (right)
  for (const [file, cx] of [['signature-coordinator.png', 538], ['signature-authorised.png', 1461]] as const) {
    const f = pub('brand', file); if (!existsSync(f)) continue;
    const img = await doc.embedPng(readFileSync(f)), box = {w: 360, h: 130}, k = Math.min(box.w / img.width, box.h / img.height), w = img.width * k, h = img.height * k;
    page.drawImage(img, {x: x(cx - w / 2), y: y(1196), width: w * S, height: h * S});
  }

  // Small QR code between the signatures: scan to check the certificate on the public page
  const verify = `${d.baseUrl.replace(/\/$/, '')}/verify/${encodeURIComponent(d.code)}`;
  const qr = await doc.embedPng(await QRCode.toBuffer(verify, {margin: 0, width: 260, errorCorrectionLevel: 'M'}));
  page.drawImage(qr, {x: x(940), y: y(1195), width: 120 * S, height: 120 * S});
  centre('Scan to verify', sans, 6.5, 1000, 1222, MUTED);
  return doc.save();
}
