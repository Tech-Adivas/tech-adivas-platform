// Reads authored source files that may be split into parts: <Module>.json and/or <Module>.<part>.json (parts are concatenated in name order).
import {readFileSync, readdirSync, existsSync} from 'node:fs';
export const SRC = 'content/da/src';
export function readParts(kind, mod) {
  const dir = `${SRC}/${kind}`; if (!existsSync(dir)) return {files: [], list: []};
  const files = readdirSync(dir).filter(f => f === `${mod}.json` || (f.startsWith(mod + '.') && f.endsWith('.json'))).sort();
  const list = [];
  for (const f of files) { const v = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')); if (!Array.isArray(v)) throw new Error(`${dir}/${f}: must be a JSON array`); list.push(...v); }
  return {files, list};
}
