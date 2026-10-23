/**
 * Course search shared by the catalogue, the quick-search box and "Ask ADIVAS". Pure functions with no catalogue import, so a client component can
 * use it with a small index passed in from the server.
 *
 * What it forgives: capital letters, hyphens and spacing ("e-commerce", "ecommerce"), joined words ("powerbi"), a word typed in part ("pyth", "jav"),
 * one wrong letter in a longer word ("pyton", "javscript"), and common short names ("js", "ml", "dotnet", "cpp"). Every word typed must be found
 * somewhere for a programme to match; results are ordered best first (a word in the title beats one in the topics, which beats one in the summary).
 * When nothing matches every word, `partial` is true and the programmes that match at least one word are returned instead of an empty list.
 */
export type SearchItem = {id: string; title: string; summary: string; topics: readonly string[]};

/** Lower-case words only: "E-Commerce" and "e commerce" both become "e commerce". */
export const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9+#.\u0B80-\u0BFF]+/g, ' ').replace(/(^| )\.+|\.+( |$)/g, ' ').trim();

/** Alternative names people type, added to what a programme is searched by. */
export const ALIASES: [RegExp, string][] = [
  [/\be commerce\b/, 'ecommerce online shop online selling'], [/\bmicrosoft office\b|\bms office\b/, 'msoffice ms office microsoft office'],
  [/\bartificial intelligence\b/, 'ai'], [/\bmachine learning\b/, 'ml'], [/\bjavascript\b/, 'js'], [/\bpower bi\b/, 'powerbi'],
  [/\bcyber ?security\b/, 'cybersecurity security hacking'], [/\bautocad\b/, 'cad'], [/\bdevops\b/, 'cloud'], [/\bc\+\+\b/, 'cpp'],
  [/\bjava\b/, 'jvm jdk spring'], [/\bpython\b/, 'py django flask pandas'], [/\bmern\b/, 'react node mongodb express javascript web'],
  [/\bfull stack\b/, 'fullstack web developer'], [/\bfrontend\b/, 'front end html css web'], [/\bsql\b/, 'database mysql'],
  [/\bexcel\b/, 'spreadsheet'], [/\btally\b/, 'accounts accounting gst'], [/\bdigital marketing\b/, 'seo social media ads'],
  [/\bgenerative ai\b/, 'genai chatgpt llm prompt'],
];

/** Short or alternative words a visitor may type, and the words they stand for. */
export const SYNONYMS: Record<string, string[]> = {
  js: ['javascript'], ml: ['machine learning'], cpp: ['c++'], genai: ['generative'], llm: ['generative'],
  chatgpt: ['generative', 'prompt'], powerbi: ['power bi'], py: ['python'], reactjs: ['react'], nodejs: ['node'], coding: ['programming'],
  programmer: ['programming'], developer: ['programming', 'development'], accounts: ['accounting', 'tally'],
  hacking: ['security', 'cyber'], kids: ['kids', 'children'], seo: ['marketing', 'seo'], job: ['career', 'job'],
};

/** Whole technology names that must not match the start of a longer one. */
const NO_PREFIX = new Set(['java']);

const words = (t: string) => norm(t).split(' ').filter(Boolean);

/** Edit distance, capped: returns more than `max` as soon as it is certain. */
function within(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  let prev = Array.from({length: b.length + 1}, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let best = i;
    for (let j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); best = Math.min(best, cur[j]); }
    if (best > max) return false;
    prev = cur;
  }
  return prev[b.length] <= max;
}

type Prepared = {title: string[]; id: string; topics: string[]; summary: string[]; extra: string[]; joined: string};
const cache = new WeakMap<object, Prepared>();
function prepare(c: SearchItem): Prepared {
  const hit = cache.get(c); if (hit) return hit;
  const all = norm(`${c.id} ${c.title} ${c.summary} ${c.topics.join(' ')}`);
  let extra = '';
  for (const [re, add] of ALIASES) if (re.test(all)) extra += ' ' + add;
  const p = {title: words(c.title), id: norm(c.id.replace(/-/g, ' ')), topics: words(c.topics.join(' ')), summary: words(c.summary), extra: words(extra), joined: (all + extra).replace(/ /g, '')};
  cache.set(c, p); return p;
}

/** How well one typed word matches a programme: 0 when it does not. Accepts each alternative the word can stand for and keeps the best. */
function wordScore(w: string, p: Prepared): number {
  let best = 0;
  for (const alt of [w, ...(SYNONYMS[w] ?? [])]) {
    const parts = alt.split(' ');
    const one = (x: string): number => {
      const exactOnly = x.length < 4 || NO_PREFIX.has(x);   // short words and whole technology names never match the start of a longer word: "net" is not "network", "java" is not "javascript"
      let s = 0;
      if (p.title.includes(x)) s = 10; else if ((!exactOnly || (x.length === 3 && !NO_PREFIX.has(x))) && p.title.some(t => t.startsWith(x))) s = 7;   // a three-letter start still finds a title as you type ("jav", "pyt")
      else if (p.id.split(' ').includes(x)) s = 6;
      else if (p.topics.includes(x)) s = 5; else if (!exactOnly && p.topics.some(t => t.startsWith(x))) s = 4;
      else if (p.extra.includes(x)) s = 3;
      else if (p.summary.includes(x)) s = 2; else if (!exactOnly && p.summary.some(t => t.startsWith(x))) s = 1.5;
      else if (!exactOnly && p.joined.includes(x)) s = 1;
      else if (x.length >= 5 && [...p.title, ...p.topics].some(t => t.length >= 4 && within(x, t, 1))) s = 2.5;
      return s;
    };
    const s = parts.length === 1 ? one(parts[0]) : (parts.every(x => one(x) > 0) ? Math.min(...parts.map(one)) : 0);
    if (s > best) best = s;
  }
  return best;
}

export type SearchResult<T> = {items: T[]; partial: boolean};

/** Programmes that match what was typed, best first. An empty query returns every programme in the given order. */
export function searchCourses<T extends SearchItem>(list: readonly T[], query: string, opts: {loose?: boolean} = {}): SearchResult<T> {
  const ws = words(query);
  if (!ws.length) return {items: [...list], partial: false};
  const joinedQ = ws.join('');
  const scored = list.map((c, i) => {
    const p = prepare(c);
    const per = ws.map(w => wordScore(w, p));
    const phrase = ws.length > 1 && p.joined.includes(joinedQ) ? 2 : 0;
    return {c, i, per, total: per.reduce((a, b) => a + b, 0) + phrase, all: per.every(s => s > 0) || phrase > 0};
  });
  const full = scored.filter(r => r.all).sort((a, b) => b.total - a.total || a.i - b.i);
  if (full.length || opts.loose === false) return {items: full.map(r => r.c), partial: false};
  const some = scored.filter(r => r.per.some(s => s > 0)).sort((a, b) => b.total - a.total || a.i - b.i);
  return {items: some.map(r => r.c), partial: some.length > 0};
}

/** Words that carry no meaning for finding a passage ("what is the fee for tally" searches for "fee" and "tally"). */
const STOP = new Set(('a an and are as at be but by can could do does did for from get give has have how i if in into is it its me my of on or our please so tell than that the their them then there these they this to u us was we what when where which who why will with would you your about any all also am been being just like need want ask know tell course courses programme programmes information info details என்ன உள்ளது எனக்கு நான் இது அது மற்றும் உங்கள் உங்களுக்கு').split(' '));
export const keywords = (q: string) => words(q).filter(w => !STOP.has(w) && w.length > 1);

/**
 * Finds the passages a plain-language question is about. Unlike searchCourses (every word must match), this scores each meaningful word on its
 * own and returns the best few, so "can I join after class 12 and what is the fee" still finds the passages on eligibility and fees.
 */
export function rankPassages<T extends SearchItem>(list: readonly T[], question: string, limit = 6): {item: T; score: number}[] {
  const ws = keywords(question);
  if (!ws.length) return [];
  return list.map((c, i) => {
    const p = prepare(c);
    let score = 0, hit = 0;
    for (const w of ws) { const s = wordScore(w, p); if (s > 0) { score += s; hit++; } }
    return {item: c, i, score: score * (1 + hit / ws.length), hit};
  }).filter(r => r.hit > 0).sort((a, b) => b.score - a.score || a.i - b.i).slice(0, limit).map(r => ({item: r.item, score: r.score}));
}
