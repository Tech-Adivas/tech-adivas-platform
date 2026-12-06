import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {loadLib} from './load-ts.mjs';
const load=await loadLib(['cashflow-format','finance-language']),require=createRequire(import.meta.url);
let code=ts.transpileModule(readFileSync('app/finance/money-table.tsx','utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText;
code=code.replace(/from (['"])@\/lib\/([\w-]+)\1/g,"from './$2.mjs'").replace(/from ['"]react\/jsx-runtime['"]/g,"from '"+pathToFileURL(require.resolve('react/jsx-runtime')).href+"'");
writeFileSync(load.dir+'/money-table.mjs',code);const Table=(await import(pathToFileURL(load.dir+'/money-table.mjs').href)).default;
const row={id:'synthetic-due',amount_paise:10000,settled_paise:4000,counterparty:'Synthetic employee',category:'Salary',direction:'payment',certainty:'confirmed',owner_name:'Synthetic owner',expected_on:'2026-11-01',original_due:'2026-11-01'};
const render=props=>renderToStaticMarkup(createElement(Table,{rows:[row],history:false,writable:true,actorId:'owner',onRecord:()=>{},onRevise:()=>{},...props}));
test('partial payments show the remaining amount and put both actions in their own cell',()=>{
 const html=render({});assert.ok(html.includes('₹60.00'));assert.ok(html.includes('of ₹100.00 total'));assert.ok(html.includes('data-label="Actions"'));assert.equal((html.match(/<button/g)||[]).length,2);
 const details=html.slice(html.indexOf('class="ui-record-details"'),html.indexOf('class="ui-record-actions"'));assert.ok(!details.includes('<button'));assert.ok(html.includes('First due:'));assert.ok(html.includes('Change date for Synthetic employee'));
});
test('unknown amounts never offer a payment action; review-only users see no actions',()=>{
 const unknown=render({rows:[{...row,amount_paise:null}]});assert.ok(unknown.includes('Not confirmed'));assert.equal((unknown.match(/<button/g)||[]).length,1);assert.ok(!unknown.includes('Record money out for'));
 const review=render({writable:false});assert.ok(!review.includes('<button'));assert.ok(!review.includes('data-label="Actions"'));
});
test('history keeps its recorded amount and flags without showing obligation actions',()=>{
 const html=render({history:true,rows:[{...row,kind:'receipt',method:'upi',occurred_on:'2026-11-03',historical:true,voided:true,reference:'SYNTHETIC-REF'}]});assert.ok(html.includes('₹100.00'));assert.ok(html.includes('Already included in starting balance'));assert.ok(html.includes('Cancelled'));assert.ok(html.includes('SYNTHETIC-REF'));assert.ok(!html.includes('<button'));
});
