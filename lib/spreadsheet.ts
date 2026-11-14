/**
 * Reads the files people bring to an import, in the browser or on the server, with no extra library:
 *  - CSV (quotes, commas and line breaks inside quotes),
 *  - Excel .xlsx (the first worksheet; text, numbers and shared strings; dates arrive as Excel serial numbers and the importer converts them),
 *  - vCard .vcf contact exports (name, phone, email, organisation).
 * Every reader returns rows of text, the first row being the column names.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], cell = '', q = false;
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some(x => x.trim())) rows.push(row); row = []; }
    else cell += c;
  }
  row.push(cell); if (row.some(x => x.trim())) rows.push(row);
  return rows;
}

export function parseVcf(text: string): string[][] {
  const out: string[][] = [['Name', 'Phone', 'Email', 'Organisation']];
  for (const card of text.replace(/\r/g, '').replace(/\n[ \t]/g, '').split(/BEGIN:VCARD/i).slice(1)) {
    const f = (re: RegExp) => (card.match(re)?.[1] ?? '').trim();
    let name = f(/^FN[^:\n]*:(.*)$/im); if (!name) name = f(/^N[^:\n]*:(.*)$/im).split(';').reverse().join(' ').trim();
    out.push([name, f(/^TEL[^:\n]*:(.*)$/im), f(/^EMAIL[^:\n]*:(.*)$/im), f(/^ORG[^:\n]*:(.*)$/im).replace(/;/g, ' ').trim()]);
  }
  return out;
}

const xmlText = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&amp;/g, '&');
async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
/** A small zip reader: finds the files in the central directory and inflates the ones asked for. */
async function unzip(buf: ArrayBuffer, want: (name: string) => boolean): Promise<Map<string, string>> {
  const b = new Uint8Array(buf), v = new DataView(buf), out = new Map<string, string>();
  let eocd = -1; for (let i = b.length - 22; i >= Math.max(0, b.length - 65_557); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('This does not look like an Excel (.xlsx) file.');
  let p = v.getUint32(eocd + 16, true); const n = v.getUint16(eocd + 10, true), dec = new TextDecoder();
  for (let k = 0; k < n; k++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const method = v.getUint16(p + 10, true), csize = v.getUint32(p + 20, true), nlen = v.getUint16(p + 28, true), xlen = v.getUint16(p + 30, true), clen = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true);
    const name = dec.decode(b.subarray(p + 46, p + 46 + nlen)); p += 46 + nlen + xlen + clen;
    if (!want(name)) continue;
    const start = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true), raw = b.subarray(start, start + csize);
    out.set(name, dec.decode(method === 0 ? raw : await inflate(raw)));
  }
  return out;
}
const colIndex = (ref: string) => { let n = 0; for (const ch of ref.replace(/[^A-Z]/gi, '').toUpperCase()) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
export async function parseXlsx(buf: ArrayBuffer): Promise<string[][]> {
  const files = await unzip(buf, n => n === 'xl/sharedStrings.xml' || /^xl\/worksheets\/sheet\d+\.xml$/.test(n));
  const sheetName = [...files.keys()].filter(k => k.startsWith('xl/worksheets/')).sort((a, c) => a.localeCompare(c, undefined, {numeric: true}))[0];
  if (!sheetName) throw new Error('No worksheet was found in this file.');
  const shared = [...(files.get('xl/sharedStrings.xml') ?? '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => xmlText([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join('')));
  const rows: string[][] = [];
  for (const rm of files.get(sheetName)!.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const row: string[] = [];
    for (const cm of rm[1].matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cm[1], body = cm[2] ?? '', ref = attrs.match(/r="([A-Z]+\d+)"/)?.[1] ?? '', type = attrs.match(/t="(\w+)"/)?.[1] ?? '';
      const val = body.match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? '', inline = body.match(/<is>[\s\S]*?<t[^>]*>([\s\S]*?)<\/t>/)?.[1];
      row[ref ? colIndex(ref) : row.length] = type === 's' ? shared[Number(val)] ?? '' : type === 'inlineStr' ? xmlText(inline ?? '') : xmlText(val);
    }
    for (let i = 0; i < row.length; i++) row[i] ??= '';
    if (row.some(x => x.trim())) rows.push(row);
  }
  return rows;
}
/** Chooses the reader from the file name. */
export async function readTable(file: {name: string; text: () => Promise<string>; arrayBuffer: () => Promise<ArrayBuffer>}): Promise<string[][]> {
  if (/\.xlsx$/i.test(file.name)) return parseXlsx(await file.arrayBuffer());
  if (/\.vcf$/i.test(file.name)) return parseVcf(await file.text());
  if (/\.csv$/i.test(file.name)) return parseCsv(await file.text());
  throw new Error('Choose a .csv, .xlsx or .vcf file. (An older .xls file: open it in Excel and save as .xlsx or .csv first.)');
}
