import {tiers, validateQuestionShape} from './course-content';

/**
 * Bulk import of questions with their answers. People prepare a spreadsheet (saved as CSV, UTF-8) or a JSON file; this turns each row
 * into a question, checks it against the same quality gate as a question written by hand, and reports every problem by row so the file can
 * be fixed and uploaded again. Pure functions: no database, usable in the browser and in tests.
 */
export const MAX_IMPORT_ROWS = 300;
export const OPTION_SLOTS = 6;

export const TEMPLATE_COLUMNS = ['week', 'level', 'type', 'skill', 'difficulty', 'marks', 'outcome', 'question_en', 'question_ta', 'explanation_en', 'explanation_ta', 'answer',
  ...Array.from({length: OPTION_SLOTS}, (_, i) => `option${i + 1}_en`), ...Array.from({length: OPTION_SLOTS}, (_, i) => `option${i + 1}_ta`)];

/** RFC 4180 CSV: quoted cells, doubled quotes, commas and line breaks inside quotes, an Excel byte-order mark. Returns rows of cells. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, ''), rows: string[][] = [];
  let row: string[] = [], cell = '', quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += ch;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && src[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some(c => c.trim() !== '')) rows.push(row); row = []; }
    else cell += ch;
  }
  if (quoted) throw new Error('A quoted cell is not closed. Check for a missing quotation mark.');
  row.push(cell); if (row.some(c => c.trim() !== '')) rows.push(row);
  return rows;
}

/** A header row plus data rows become objects keyed by lower-case column name. */
export function rowsToObjects(table: string[][]): {line: number; cells: Record<string, string>}[] {
  if (!table.length) throw new Error('The file is empty.');
  const header = table[0].map(h => h.trim().toLowerCase().replace(/[\s-]+/g, '_'));
  const must = ['week', 'type', 'question_en', 'explanation_en'];   // the Tamil columns are needed only for school-level rows
  const missing = must.filter(c => !header.includes(c));
  if (missing.length) throw new Error(`The header row is missing: ${missing.join(', ')}. Download the template to see every column.`);
  if (table.length - 1 > MAX_IMPORT_ROWS) throw new Error(`A file can hold at most ${MAX_IMPORT_ROWS} questions. Split it into smaller files.`);
  return table.slice(1).map((r, i) => ({line: i + 2, cells: Object.fromEntries(header.map((h, k) => [h, (r[k] ?? '').trim()]))}));
}

const TYPE_ALIASES: Record<string, string> = {mcq: 'mcq', single: 'mcq', 'single answer': 'mcq', multi: 'multi', multiple: 'multi', several: 'multi', 'several answers': 'multi', sequence: 'sequence', order: 'sequence', 'put in order': 'sequence', match: 'match', matching: 'match', 'match the pairs': 'match'};
const DIFFICULTY: Record<string, number> = {'1': 1, easy: 1, '2': 2, medium: 2, '3': 3, hard: 3};

export type ImportQuestion = {courseId: string; caseGroup?: string; week: number; tier: string; type: string; skill: string; difficulty: number; marks: number; outcome?: string; en: any; ta: any; answer?: number | number[]};
export type ImportItem = {line: number; question?: ImportQuestion; errors: string[]; duplicateOf?: number};

const optionList = (c: Record<string, string>, lang: 'en' | 'ta') => Array.from({length: OPTION_SLOTS}, (_, i) => c[`option${i + 1}_${lang}`] ?? '').map(s => s.trim()).reduce<string[]>((out, s, i, all) => (s || all.slice(i).some(Boolean) ? [...out, s] : out), []);
/** "A", "b", "2" -> index 0, 1, 1. Returns -1 for anything else. */
const slot = (s: string, max: number) => { const t = s.trim().toUpperCase(); const n = /^[A-F]$/.test(t) ? t.charCodeAt(0) - 64 : /^\d+$/.test(t) ? Number(t) : -1; return n >= 1 && n <= max ? n - 1 : -1; };

export function rowToQuestion(courseId: string, weeks: number, cells: Record<string, string>): {question?: ImportQuestion; errors: string[]} {
  const errors: string[] = [], c = cells, g = (k: string) => (c[k] ?? '').trim();
  const type = TYPE_ALIASES[g('type').toLowerCase()];
  if (!type) return {errors: [`Type "${g('type')}" is not recognised. Use mcq, multi, sequence or match.`]};
  const week = /^\d+$/.test(g('week')) ? Number(g('week')) : NaN;
  if (!Number.isInteger(week) || week < 1 || week > weeks) errors.push(`Week must be a number from 1 to ${weeks}.`);
  const level = (g('level') || 'college').toLowerCase();
  if (!tiers.some(t => t.id === level)) errors.push(`Level "${g('level')}" is not recognised. Use school, college or professional.`);
  const difficulty = DIFFICULTY[(g('difficulty') || '1').toLowerCase()];
  if (!difficulty) errors.push('Difficulty must be 1 (easy), 2 (medium) or 3 (hard).');
  const marks = g('marks') === '' ? 1 : /^\d+$/.test(g('marks')) ? Number(g('marks')) : NaN;
  if (!Number.isInteger(marks) || marks < 1 || marks > 5) errors.push('Marks must be a whole number from 1 to 5.');
  const outcome = g('outcome');
  if (outcome && !/^O\d+$/.test(outcome)) errors.push('Outcome must look like O1, or be left empty.');
  const en = optionList(c, 'en'), school = level === 'school', ta = school ? optionList(c, 'ta') : en;
  if (school && (!g('question_ta') || !g('explanation_ta'))) errors.push('School-level questions need the Tamil question and the Tamil explanation (Tamil is for school students only).');
  const body = (lang: 'en' | 'ta', list: string[]) => ({q: g(`question_${school ? lang : 'en'}`), explain: g(`explanation_${school ? lang : 'en'}`),
    ...(type === 'match' ? {pairs: list.map(s => { const [l, ...r] = s.split('=>'); return {l: (l ?? '').trim(), r: r.join('=>').trim()}; })} : type === 'sequence' ? {items: list} : {options: list}),
  });
  let answer: number | number[] | undefined;
  if (type === 'mcq' || type === 'multi') {
    if (en.length !== ta.length) errors.push(`There are ${en.length} English options but ${ta.length} Tamil options. They must match.`);
    const raw = g('answer');
    if (!raw) errors.push('The answer column is empty. Give the number (or letter) of the correct option' + (type === 'multi' ? 's, separated by commas, for example 1,3.' : '.'));
    else {
      const picks = raw.split(/[,;|\s]+/).filter(Boolean).map(p => slot(p, en.length));
      if (picks.some(p => p < 0)) errors.push(`The answer "${raw}" does not point at an option (there are ${en.length}).`);
      else if (type === 'mcq') { if (picks.length !== 1) errors.push('A single-answer question needs exactly one correct option.'); else answer = picks[0]; }
      else answer = [...new Set(picks)].sort((a, b) => a - b);
    }
  } else if (type === 'match') {
    if (en.some(s => !s.includes('=>')) || ta.some(s => !s.includes('=>'))) errors.push('Each pair is written as "left => right" in both languages.');
  }
  if (errors.length) return {errors};
  const question: ImportQuestion = {courseId, caseGroup: g('case_group').slice(0, 40), week, tier: level, type, skill: g('skill'), difficulty, marks, outcome: outcome || undefined, en: body('en', en), ta: body('ta', ta), answer};
  const problems = validateQuestionShape({id: 'row', ...question}, weeks).map(p => p.replace(/^question row[.:]?\w*:? ?/, ''));
  return problems.length ? {errors: problems} : {question, errors: []};
}

/** Maps every row of a parsed file, and flags the same question appearing twice in the file. */
export function mapRows(courseId: string, weeks: number, rows: {line: number; cells: Record<string, string>}[]): ImportItem[] {
  const seen = new Map<string, number>();
  return rows.map(r => {
    const out = rowToQuestion(courseId, weeks, r.cells), key = `${out.question?.type}|${out.question?.en.q.toLowerCase().replace(/\s+/g, ' ')}`;
    if (out.question && seen.has(key)) return {line: r.line, errors: [`Skipped: this question appears more than once in the file (first on line ${seen.get(key)}).`], duplicateOf: seen.get(key)};
    if (out.question) seen.set(key, r.line);
    return {line: r.line, ...out};
  });
}

/** A JSON file: an array of questions shaped like the ones the question form saves ({week, tier, type, skill, difficulty, marks, en, ta, answer}). */
export function mapJson(courseId: string, weeks: number, data: unknown): ImportItem[] {
  if (!Array.isArray(data)) throw new Error('The file must contain a list of questions.');
  if (data.length > MAX_IMPORT_ROWS) throw new Error(`A file can hold at most ${MAX_IMPORT_ROWS} questions. Split it into smaller files.`);
  const seen = new Map<string, number>();
  return data.map((raw: any, i) => {
    const q: ImportQuestion = {courseId, week: raw?.week, tier: raw?.tier ?? raw?.level ?? 'college', type: TYPE_ALIASES[String(raw?.type).toLowerCase()] ?? raw?.type, skill: String(raw?.skill ?? ''), difficulty: raw?.difficulty ?? 1, marks: raw?.marks ?? 1, outcome: raw?.outcome || undefined, en: raw?.en, ta: raw?.ta, answer: raw?.answer};
    const errors = typeof raw === 'object' && raw ? validateQuestionShape({id: 'row', ...q}, weeks).map(p => p.replace(/^question row[.:]?\w*:? ?/, '')) : ['This entry is not a question.'];
    const key = `${q.type}|${String(q.en?.q ?? '').toLowerCase().replace(/\s+/g, ' ')}`;
    if (!errors.length && seen.has(key)) return {line: i + 1, errors: [`Skipped: this question appears more than once in the file (first on entry ${seen.get(key)}).`], duplicateOf: seen.get(key)};
    if (!errors.length) seen.set(key, i + 1);
    return errors.length ? {line: i + 1, errors} : {line: i + 1, question: q, errors};
  });
}

const csvCell = (v: string) => (/[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v);
/** The template people download: the header plus one worked example of each question type. */
export function templateCsv(): string {
  const row = (o: Record<string, string>) => TEMPLATE_COLUMNS.map(c => csvCell(o[c] ?? '')).join(',');
  const base = {level: 'college', difficulty: '1', marks: '1', outcome: ''};
  const rows = [
    {...base, week: '1', type: 'mcq', skill: 'Saving files', question_en: 'Which key combination saves the current file?', question_ta: 'தற்போதைய கோப்பைச் சேமிக்கும் விசை சேர்க்கை எது?', explanation_en: 'Control and S saves the file you are working on.', explanation_ta: 'Control மற்றும் S விசைகள் கோப்பைச் சேமிக்கும்.', answer: '1',
      option1_en: 'Ctrl + S', option2_en: 'Ctrl + P', option3_en: 'Ctrl + X', option4_en: 'Ctrl + Z', option1_ta: 'Ctrl + S', option2_ta: 'Ctrl + P', option3_ta: 'Ctrl + X', option4_ta: 'Ctrl + Z'},
    {...base, week: '1', type: 'multi', skill: 'Safe passwords', difficulty: '2', marks: '2', question_en: 'Which of these make a password stronger?', question_ta: 'கடவுச்சொல்லை வலிமையாக்குபவை எவை?', explanation_en: 'Length and a mix of characters help; reuse and personal details do not.', explanation_ta: 'நீளமும் கலவையான எழுத்துகளும் உதவும்; மீண்டும் பயன்படுத்துவது உதவாது.', answer: '1,3',
      option1_en: 'Make it long', option2_en: 'Use your birth date', option3_en: 'Mix letters, numbers and symbols', option4_en: 'Use it on every site', option1_ta: 'நீளமாக வைக்கவும்', option2_ta: 'பிறந்த தேதியைப் பயன்படுத்தவும்', option3_ta: 'எழுத்து, எண், குறியீடுகளைக் கலக்கவும்', option4_ta: 'எல்லா தளங்களிலும் பயன்படுத்தவும்'},
    {...base, week: '2', type: 'sequence', skill: 'Backing up', question_en: 'Put the steps of making a backup in order.', question_ta: 'காப்புப் பிரதி எடுக்கும் படிகளை வரிசைப்படுத்துக.', explanation_en: 'Choose the files, connect the drive, copy, then check.', explanation_ta: 'கோப்புகளைத் தேர்வு செய்து, டிரைவை இணைத்து, நகலெடுத்து, சரிபார்க்கவும்.', answer: '',
      option1_en: 'Choose the files', option2_en: 'Connect the drive', option3_en: 'Copy the files', option4_en: 'Check the copy', option1_ta: 'கோப்புகளைத் தேர்வு செய்க', option2_ta: 'டிரைவை இணைக்க', option3_ta: 'கோப்புகளை நகலெடுக்க', option4_ta: 'நகலைச் சரிபார்க்க'},
    {...base, week: '2', type: 'match', skill: 'File types', question_en: 'Match each file type with what it holds.', question_ta: 'ஒவ்வொரு கோப்பு வகையையும் அதில் உள்ளதுடன் பொருத்துக.', explanation_en: 'Each extension tells you what kind of file it is.', explanation_ta: 'ஒவ்வொரு நீட்டிப்பும் கோப்பின் வகையைக் காட்டும்.', answer: '',
      option1_en: '.docx => A document', option2_en: '.xlsx => A spreadsheet', option3_en: '.jpg => A photo', option1_ta: '.docx => ஆவணம்', option2_ta: '.xlsx => விரிதாள்', option3_ta: '.jpg => புகைப்படம்'},
  ];
  return '﻿' + [TEMPLATE_COLUMNS.join(','), ...rows.map(row)].join('\r\n') + '\r\n';
}
