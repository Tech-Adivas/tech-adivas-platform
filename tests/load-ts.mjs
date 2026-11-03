// Compiles lib/*.ts to a temp directory so Node's built-in test runner can import them without extra dependencies.
import ts from 'typescript';
import {mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

export async function loadLib(names) {
  const dir = mkdtempSync(join(tmpdir(), 'adivas-lib-'));
  for (const n of names) {
    let out = ts.transpileModule(readFileSync(`lib/${n}.ts`, 'utf8'), {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText;
    out = out.replace(/from '\.\/([\w-]+)'/g, "from './$1.mjs'");
    writeFileSync(join(dir, n + '.mjs'), out);
  }
  return n => import(pathToFileURL(join(dir, n + '.mjs')).href);
}
