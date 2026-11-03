import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {loadLib} from './load-ts.mjs';
const load=await loadLib(['finance-language']),require=createRequire(import.meta.url);
let code=ts.transpileModule(readFileSync('app/finance/export-panel.tsx','utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText;
code=code.replace(/from (['"])@\/lib\/([\w-]+)\1/g,"from './$2.mjs'").replace(/from ['"]react\/jsx-runtime['"]/g,"from '"+pathToFileURL(require.resolve('react/jsx-runtime')).href+"'");
writeFileSync(load.dir+'/export-panel.mjs',code);const Panel=(await import(pathToFileURL(load.dir+'/export-panel.mjs').href)).default;
const render=(job,props={})=>renderToStaticMarkup(createElement(Panel,{job,busy:false,checking:false,onPrepare:()=>{},onCheck:()=>{},...props}));
test('waiting exports offer a separate progress control and prevent duplicate preparation',()=>{
 const h=render({id:'synthetic',status:'queued',processed:0});assert.match(h,/Waiting/);assert.match(h,/0 rows/);assert.match(h,/<button[^>]*disabled=""[^>]*>Prepare spreadsheet/);assert.match(h,/>Check progress<\/button>/);assert.ok(!h.includes('export-download'));
});
test('ready exports expose an encoded download and allow a fresh spreadsheet',()=>{
 const h=render({id:'synthetic&other=1',status:'complete',processed:123457,expires_at:'2099-11-03T12:00:00Z'});assert.ok(h.includes('id=synthetic%26other%3D1'));assert.match(h,/1,23,457 rows/);assert.match(h,/>Prepare spreadsheet<\/button>/);assert.ok(h.includes('Available until'));assert.ok(h.includes('100 paise = ₹1'));assert.ok(!h.includes('Check progress'));
});
test('expired downloads are hidden and failed jobs offer retry',()=>{
 const expired=render({id:'old',status:'complete',expires_at:'2000-01-01T00:00:00Z'});assert.ok(expired.includes('Link expired'));assert.ok(!expired.includes('export-download'));assert.ok(expired.includes('Prepare again'));
 const failed=render({id:'failed',status:'failed'});assert.ok(failed.includes('Prepare again'));assert.ok(!failed.includes('export-download'));
});
test('checking progress disables repeat checks without changing the status text',()=>{
 const h=render({id:'working',status:'working',processed:71},{checking:true});assert.match(h,/<button[^>]*disabled=""[^>]*>Checking…/);assert.ok(h.includes('71 rows'));assert.ok(h.includes('Preparing'));
});
