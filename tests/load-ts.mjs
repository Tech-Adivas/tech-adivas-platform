// Compiles lib/*.ts to a temp directory so Node's built-in test runner can import them without extra dependencies.
// The listed modules are compiled together with everything they import from ./ (followed transitively), so a library that gains a
// dependency never breaks a test that did not list it.
import ts from 'typescript';
import {existsSync, mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

// Modules that moved to the shared platform kit (@tech-adivas-tass/platform-kit) are compiled from the installed package.
const KIT_LIB = 'node_modules/@tech-adivas-tass/platform-kit/src/lib';
const KIT_IMPORT = /from\s+'@tech-adivas-tass\/platform-kit\/lib\/([\w-]+)'/g;
const libFile = n => existsSync(`lib/${n}.ts`) ? `lib/${n}.ts` : `${KIT_LIB}/${n}.ts`;

export async function loadLib(names) {
  const dir = mkdtempSync(join(tmpdir(), 'adivas-lib-')), seen = new Set(), queue = [...names];
  while (queue.length) {
    const n = queue.shift(); if (seen.has(n)) continue; seen.add(n);
    const src = readFileSync(libFile(n), 'utf8');
    for (const m of src.matchAll(/(?:from|import)\s+'\.\/([\w-]+)'/g)) if (!seen.has(m[1]) && existsSync(libFile(m[1]))) queue.push(m[1]);
    for (const m of src.matchAll(KIT_IMPORT)) if (!seen.has(m[1])) queue.push(m[1]);
    const flat = src.replace(KIT_IMPORT, "from './$1'");   // kit imports become siblings in the temp directory
    let out = ts.transpileModule(flat, {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText;
    for (const j of src.matchAll(/from\s+'\.\/([\w.-]+\.json)'/g)) writeFileSync(join(dir, j[1]), readFileSync(`lib/${j[1]}`));   // JSON data files sit next to the compiled libraries
    out = out.replace(/from '\.\/([\w.-]+\.json)'/g, "from './$1' with {type: 'json'}");
    out = out.replace(/from '\.\/([\w-]+)'/g, "from './$1.mjs'");
    writeFileSync(join(dir, n + '.mjs'), out);
  }
  const load = n => import(pathToFileURL(join(dir, n + '.mjs')).href);
  load.dir = dir;   // so a test can compile one more file (for example proxy.ts) next to the libraries
  return load;
}
